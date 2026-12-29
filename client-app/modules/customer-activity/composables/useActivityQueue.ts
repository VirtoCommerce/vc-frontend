import { partition } from "lodash-es";
import { v4 as uuidv4 } from "uuid";
import { globals } from "@/core/globals";
import { Logger } from "@/core/utilities/logger";
import { pushCustomerActivityEvents } from "../api/graphql/mutations/pushCustomerActivityEvents";
import { CAMPAIGN_FIELDS } from "../arrival";
import {
  CAMPAIGN_DETAILS_EVENT,
  DEBUG_PREFIX,
  FLUSH_DELAY_MS,
  MAX_BATCH_SIZE,
  MAX_KEEPALIVE_BATCH_BYTES,
  MAX_PROPERTIES_LENGTH,
  MAX_SEND_ATTEMPTS,
  SESSION_START_EVENT,
} from "../constants";
import { getIdentityKey } from "../identity";
import { createSessionStarts, getSessionStartId } from "../session-start";
import type { InputCustomerActivityEventType } from "../api/graphql/types";
import type { ArrivalType } from "../arrival";
import type { SessionType, VisitSessionType } from "../session";
import type { CaptureReservedType, MomentType, VisitedPageType } from "../types";

type QueuedEventType = {
  event: InputCustomerActivityEventType;
  /** The identity key of whoever it is an event of. */
  visitor: string;
  sessionId: string;
  anonymousId?: string;
  attempts: number;
};

/** What an event is recorded under. */
type OwnerType = Pick<QueuedEventType, "anonymousId"> & { moment: MomentType; session: SessionType };

type ActivityQueueOptionsType = {
  collectedEvents: ReadonlySet<string>;
  isCollecting: () => boolean;
  readMoment: () => MomentType;
  visitSession: Pick<VisitSessionType, "continueSession" | "getAnonymousId" | "rememberCampaign">;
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
    context: JSON.stringify(createContext(page, session.start)),
  };
}

function createContext(page: VisitedPageType, { path, referrer, campaign }: SessionType["start"]) {
  return {
    landing_path: path,
    referrer,
    ...Object.fromEntries(CAMPAIGN_FIELDS.map((field) => [`utm_${field}`, campaign[field]])),
    path: page.path,
    language: navigator.language,
    screen: `${screen.width}x${screen.height}`,
  };
}

export function useActivityQueue({
  collectedEvents,
  isCollecting,
  readMoment,
  visitSession,
}: ActivityQueueOptionsType) {
  const sessionStarts = createSessionStarts();
  const encoder = new TextEncoder();

  // Aborted by `clear`, for what is under way and would come to the queue or the storage after it.
  let collection = new AbortController();
  let queue: QueuedEventType[] = [];
  let flushTimer: ReturnType<typeof setTimeout> | undefined;

  function capture(eventName: string, properties?: Record<string, unknown>, happened?: MomentType): void {
    if (!isCollected(eventName)) {
      return;
    }

    const serializedProperties = serializeProperties(properties);
    const owner = serializedProperties === undefined ? undefined : settleOwner(happened ?? readMoment());

    if (serializedProperties !== undefined && owner) {
      record(owner, eventName, serializedProperties);
    }
  }

  /** The session and the guest id are settled now: by the time the event is complete, there may be others. */
  function reserve(eventName: string, happened: MomentType): CaptureReservedType | undefined {
    const owner = isCollected(eventName) ? settleOwner(happened) : undefined;

    if (!owner) {
      return undefined;
    }

    const { signal } = collection;

    return (properties) => {
      const serializedProperties = serializeProperties(properties);

      if (serializedProperties !== undefined && !signal.aborted && isCollecting() && isOfWhoIsHere(happened)) {
        record(owner, eventName, serializedProperties);
      }
    };
  }

  /** Any event starts the session. This is for when there may be none: a page load, a change of visitor. */
  function ensureSessionStarted(happened?: MomentType): void {
    const owner = isCollected(SESSION_START_EVENT) ? settleOwner(happened ?? readMoment()) : undefined;

    if (owner) {
      recordSessionStart(owner);
    }
  }

  /**
   * The id of the session an event of this moment has, for an event the platform records itself. It counts as activity,
   * as that event would: the session goes on, or a new one starts. None when nothing would be collected.
   */
  function joinSession(): string | undefined {
    const owner = isCollecting() ? settleOwner(readMoment()) : undefined;

    if (owner) {
      recordSessionStart(owner);
    }

    return owner?.session.id;
  }

  function isCollected(eventName: string): boolean {
    return collectedEvents.has(eventName) && isCollecting();
  }

  /** The backend takes an event for one of the token's user and operator, whoever they are by the time it comes. */
  function isOfWhoIsHere({ identity }: MomentType): boolean {
    return getIdentityKey(identity) === getVisitor();
  }

  function getVisitor(): string {
    return getIdentityKey(readMoment().identity);
  }

  /** Continues or starts the session, so ask only for an event that is collected. */
  function settleOwner(moment: MomentType): OwnerType | undefined {
    const visit = isOfWhoIsHere(moment) ? visitSession.continueSession(moment) : undefined;

    if (!visit) {
      return undefined;
    }

    const { session, laterArrival } = visit;
    const anonymousId = moment.identity ? undefined : visitSession.getAnonymousId();

    // Only now: the session of a guest whose events are not collected keeps how the visit started for when they sign in.
    if (!moment.identity && !anonymousId) {
      return undefined;
    }

    const owner = { moment, session, anonymousId };

    if (laterArrival) {
      tellLaterCampaign(owner, laterArrival);
    }

    return owner;
  }

  /** As of the page that was loaded with the campaign, which the visitor may have left by now. */
  function tellLaterCampaign(owner: OwnerType, { path, campaign }: ArrivalType): void {
    const moment = { ...owner.moment, page: { ...owner.moment.page, path } };

    record({ ...owner, moment }, CAMPAIGN_DETAILS_EVENT, JSON.stringify(campaign));
    visitSession.rememberCampaign(owner.session, campaign);
  }

  function record(owner: OwnerType, eventName: string, properties: string): void {
    recordSessionStart(owner);
    enqueue(owner, createEvent(eventName, properties, owner.moment, owner.session));
  }

  function recordSessionStart(owner: OwnerType): void {
    const { moment, session } = owner;
    const startId = getSessionStartId(session.id, moment.identity);

    if (!sessionStarts.isSent(startId) && !queue.some(({ event }) => event.id === startId)) {
      enqueue(owner, { ...createEvent(SESSION_START_EVENT, "{}", moment, session), id: startId });
    }
  }

  function enqueue({ moment, session, anonymousId }: OwnerType, event: InputCustomerActivityEventType): void {
    // Asked for every event here, as a session start and a campaign come along with an event of another name.
    if (!collectedEvents.has(event.name)) {
      return;
    }

    queue.push({ event, visitor: getIdentityKey(moment.identity), sessionId: session.id, anonymousId, attempts: 0 });

    if (queue.length >= MAX_BATCH_SIZE) {
      flush();
    } else {
      flushTimer ??= setTimeout(() => flush(), FLUSH_DELAY_MS);
    }
  }

  function flush({ keepalive = false }: FlushOptionsType = {}): void {
    clearTimeout(flushTimer);
    flushTimer = undefined;

    dropUnsendable();

    const batch = takeBatch(keepalive);

    batch.filter(isSessionStart).forEach(({ event }) => sessionStarts.markSent(event.id));

    for (const request of splitIntoRequests(batch)) {
      void send(request, keepalive);
    }

    if (queue.length) {
      flushTimer = setTimeout(() => flush(), FLUSH_DELAY_MS);
    }
  }

  /** What was queued before a gate closed must not leave while it is closed, nor under somebody else's token. */
  function dropUnsendable(): void {
    const visitor = isCollecting() ? getVisitor() : undefined;
    const [sendable, dropped] = partition(queue, (queued) => queued.visitor === visitor);

    loseSessionStarts(dropped);
    queue = sendable;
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
    const { signal } = collection;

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

      if (!signal.aborted) {
        offerAgain(batch);
      }

      return;
    }

    // Said only now: a request of a page being left gives no answer, so the next page sends its session start again.
    if (!signal.aborted && isCollecting()) {
      batch.filter(isSessionStart).forEach(({ event }) => sessionStarts.markDelivered(event.id));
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

  /** Dropped for good, so the next event of the session starts it again. */
  function loseSessionStarts(dropped: QueuedEventType[]): void {
    dropped.filter(isSessionStart).forEach(({ event }) => sessionStarts.markLost(event.id));
  }

  /** Also of what is under way: an event waiting to be completed, and the retry of a request. */
  function clear(): void {
    collection.abort();
    collection = new AbortController();
    clearTimeout(flushTimer);
    flushTimer = undefined;
    queue = [];
  }

  return { capture, reserve, ensureSessionStarted, joinSession, flush, clear };
}
