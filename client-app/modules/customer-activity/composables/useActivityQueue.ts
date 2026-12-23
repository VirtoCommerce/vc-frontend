import { v4 as uuidv4 } from "uuid";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { globals } from "@/core/globals";
import { Logger } from "@/core/utilities/logger";
import { getAnonymousId } from "../anonymous-id";
import { pushCustomerActivityEvents } from "../api/graphql/mutations/pushCustomerActivityEvents";
import {
  CAMPAIGN_DETAILS_EVENT,
  COLLECT_ANONYMOUS_KEY,
  DEBUG_PREFIX,
  FLUSH_DELAY_MS,
  MAX_BATCH_SIZE,
  MAX_KEEPALIVE_BATCH_BYTES,
  MAX_PROPERTIES_LENGTH,
  MAX_SEND_ATTEMPTS,
  MODULE_ID,
  SESSION_START_EVENT,
} from "../constants";
import { getIdentityKey } from "../identity";
import {
  getSessionStartId,
  isSessionStartSent,
  markSessionStartDelivered,
  markSessionStartLost,
  markSessionStartSent,
  rememberCampaign,
} from "../session";
import type { InputCustomerActivityEventType } from "../api/graphql/types";
import type { SessionType, VisitType } from "../session";
import type { CaptureReservedType, MomentType } from "../types";

type QueuedEventType = {
  event: InputCustomerActivityEventType;
  sessionId: string;
  anonymousId?: string;
  attempts: number;
};

type OwnerType = Pick<QueuedEventType, "anonymousId"> & { moment: MomentType; session: SessionType };

type ActivityQueueOptionsType = {
  collectedEvents: ReadonlySet<string>;
  isCollecting: () => boolean;
  readMoment: () => MomentType;
  /** Asked for an event that is collected, and only then: being asked keeps the session alive. None in a stale tab. */
  getSession: (moment: MomentType) => VisitType | undefined;
};

type FlushOptionsType = { keepalive?: boolean };

// The backend drops an event over its limit, so a long one goes without its item list and keeps its totals.
function serializeProperties(properties: Record<string, unknown> = {}): string | undefined {
  const json = JSON.stringify(properties);

  if (json.length <= MAX_PROPERTIES_LENGTH) {
    return json;
  }

  const shortened = JSON.stringify({ ...properties, items: undefined, visible_items: undefined });

  return shortened.length <= MAX_PROPERTIES_LENGTH ? shortened : undefined;
}

// A request names one session and one anonymous id, those its events were captured with, whoever is there by now.
function splitIntoRequests(batch: QueuedEventType[]): QueuedEventType[][] {
  const requests = new Map<string, QueuedEventType[]>();

  for (const queued of batch) {
    const key = JSON.stringify([queued.sessionId, queued.anonymousId]);
    requests.set(key, [...(requests.get(key) ?? []), queued]);
  }

  return [...requests.values()];
}

function isSessionStart({ event }: QueuedEventType): boolean {
  return event.name === SESSION_START_EVENT;
}

/** Dropped for good, so the next event of the session starts it again. */
function loseSessionStarts(dropped: QueuedEventType[]): void {
  dropped.filter(isSessionStart).forEach(({ event }) => markSessionStartLost(event.id));
}

export function useActivityQueue({ collectedEvents, isCollecting, readMoment, getSession }: ActivityQueueOptionsType) {
  const { isEnabled } = useModuleSettings(MODULE_ID);
  const encoder = new TextEncoder();

  let queue: QueuedEventType[] = [];
  let flushTimer: ReturnType<typeof setTimeout> | undefined;

  /** `session_start` only starts the session when it has not started for the visitor yet; any event does that too. */
  function capture(eventName: string, properties?: Record<string, unknown>, happened?: MomentType): void {
    if (!collectedEvents.has(eventName) || !isCollecting()) {
      return;
    }

    const serializedProperties = serializeProperties(properties);
    const owner = serializedProperties === undefined ? undefined : findOwner(happened ?? readMoment());

    if (serializedProperties !== undefined && owner) {
      record(owner, eventName, serializedProperties);
    }
  }

  /** The session and the guest id are settled now: by the time the event is complete, there may be others. */
  function reserve(happened: MomentType): CaptureReservedType | undefined {
    const owner = isCollecting() ? findOwner(happened) : undefined;

    if (!owner) {
      return undefined;
    }

    return (eventName, properties) => {
      const serializedProperties = serializeProperties(properties);

      if (serializedProperties !== undefined && isCollecting() && isOfWhoIsHere(happened)) {
        record(owner, eventName, serializedProperties);
      }
    };
  }

  /** The backend drops an event that names anybody but the token's user. */
  function isOfWhoIsHere({ identity }: MomentType): boolean {
    return getIdentityKey(identity) === getIdentityKey(readMoment().identity);
  }

  function findOwner(moment: MomentType): OwnerType | undefined {
    if (!isOfWhoIsHere(moment)) {
      return undefined;
    }

    // Also for a guest whose events are not collected: how the visit started is kept for when they sign in.
    const visit = getSession(moment);

    if (!visit || (!moment.identity && !isEnabled(COLLECT_ANONYMOUS_KEY))) {
      return undefined;
    }

    const { session, laterArrival } = visit;
    const owner = { moment, session, anonymousId: moment.identity ? undefined : getAnonymousId() };

    if (laterArrival) {
      const page = { ...moment.page, path: laterArrival.path };

      record({ ...owner, moment: { ...moment, page } }, CAMPAIGN_DETAILS_EVENT, JSON.stringify(laterArrival.campaign));
      rememberCampaign(session, laterArrival.campaign);
    }

    return owner;
  }

  function record({ moment, session, anonymousId }: OwnerType, eventName: string, properties: string): void {
    const visitor = { sessionId: session.id, anonymousId };
    const startId = getSessionStartId(session.id, moment.identity);

    if (!isSessionStartSent(startId) && !queue.some(({ event }) => event.id === startId)) {
      enqueue({ ...visitor, event: { ...createEvent(SESSION_START_EVENT, "{}", moment, session), id: startId } });
    }

    if (eventName !== SESSION_START_EVENT) {
      enqueue({ ...visitor, event: createEvent(eventName, properties, moment, session) });
    }
  }

  function createEvent(
    name: string,
    properties: string,
    { identity, page, occurredDate }: MomentType,
    session: SessionType,
  ): InputCustomerActivityEventType {
    return {
      id: uuidv4(),
      name,
      occurredDate: occurredDate.toISOString(),
      userId: identity?.userId ?? "",
      organizationId: identity?.organizationId ?? "",
      properties,
      context: JSON.stringify({
        ...session,
        // The session id travels once per request, not in every event; the other three are the tracker's own.
        id: undefined,
        last_active_at: undefined,
        visitor: undefined,
        last_campaign: undefined,
        path: page.path,
        language: navigator.language,
        screen: `${screen.width}x${screen.height}`,
      }),
    };
  }

  function enqueue(queued: Omit<QueuedEventType, "attempts">): void {
    queue.push({ ...queued, attempts: 0 });

    if (queue.length >= MAX_BATCH_SIZE) {
      flush();
    } else {
      flushTimer ??= setTimeout(() => flush(), FLUSH_DELAY_MS);
    }
  }

  function flush({ keepalive = false }: FlushOptionsType = {}): void {
    clearTimeout(flushTimer);
    flushTimer = undefined;

    // Asked again: what was queued before a gate closed must not leave while it is closed.
    if (!isCollecting()) {
      loseSessionStarts(queue);
      queue = [];
      return;
    }

    const batch = takeBatch(keepalive);

    batch.filter(isSessionStart).forEach(({ event }) => markSessionStartSent(event.id));

    for (const request of splitIntoRequests(batch)) {
      void send(request, keepalive);
    }

    if (queue.length) {
      flushTimer = setTimeout(() => flush(), FLUSH_DELAY_MS);
    }
  }

  // A browser refuses a keepalive request over its size limit, so the batch of a page being left is cut by size.
  function takeBatch(keepalive: boolean): QueuedEventType[] {
    if (!keepalive) {
      const batch = queue.slice(0, MAX_BATCH_SIZE);
      queue = queue.slice(MAX_BATCH_SIZE);

      return batch;
    }

    const batch: QueuedEventType[] = [];
    const rest: QueuedEventType[] = [];
    let bytes = 0;

    // One that does not fit stays queued without holding back the smaller ones behind it.
    for (const queued of queue) {
      const size = encoder.encode(JSON.stringify(queued.event)).length;

      if (batch.length < MAX_BATCH_SIZE && bytes + size <= MAX_KEEPALIVE_BATCH_BYTES) {
        batch.push(queued);
        bytes += size;
      } else {
        rest.push(queued);
      }
    }

    queue = rest;

    return batch;
  }

  async function send(batch: QueuedEventType[], keepalive: boolean): Promise<void> {
    const [{ sessionId, anonymousId }] = batch;

    try {
      await pushCustomerActivityEvents(
        {
          storeId: globals.storeId,
          sessionId,
          anonymousId,
          events: batch.map(({ event }) => event),
        },
        keepalive,
      );
    } catch (e) {
      Logger.debug(DEBUG_PREFIX, "batch not delivered", e);
      offerAgain(batch);
      return;
    }

    // Said only now: a request of a page being left gives no answer, so the next page sends its session start again.
    if (isCollecting()) {
      batch.filter(isSessionStart).forEach(({ event }) => markSessionStartDelivered(event.id));
    }
  }

  // The event ids are kept, so a batch the backend did store before the failure is not stored twice.
  function offerAgain(batch: QueuedEventType[]): void {
    const failed = batch.map((queued) => ({ ...queued, attempts: queued.attempts + 1 }));
    const canRetry = ({ attempts }: QueuedEventType): boolean => attempts < MAX_SEND_ATTEMPTS;
    const waiting = [...failed.filter(canRetry), ...queue].filter((queued) => !isSessionStart(queued));

    // A session start goes again for as long as an event of its session does, which would have none otherwise.
    const isOfferedAgain = (queued: QueuedEventType): boolean =>
      canRetry(queued) || (isSessionStart(queued) && waiting.some(({ sessionId }) => sessionId === queued.sessionId));

    loseSessionStarts(failed.filter((queued) => !isOfferedAgain(queued)));

    const retried = failed.filter(isOfferedAgain);

    if (retried.length) {
      queue = [...retried, ...queue];
      flushTimer ??= setTimeout(() => flush(), FLUSH_DELAY_MS);
    }
  }

  return { capture, reserve, flush };
}
