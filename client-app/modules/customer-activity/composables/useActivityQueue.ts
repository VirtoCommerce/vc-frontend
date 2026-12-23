import { v4 as uuidv4 } from "uuid";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { globals } from "@/core/globals";
import { Logger } from "@/core/utilities/logger";
import { useUser } from "@/shared/account/composables/useUser";
import { getAnonymousId } from "../anonymous-id";
import { pushCustomerActivityEvents } from "../api/graphql/mutations/pushCustomerActivityEvents";
import {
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
import { getCustomerIdentity, getIdentityKey } from "../identity";
import { isSessionStartedFor, markSessionStartedFor } from "../session";
import type { InputCustomerActivityEventType } from "../api/graphql/types";
import type { CustomerIdentityType } from "../identity";
import type { SessionType } from "../session";
import type { CaptureOptionsType, VisitedPageType } from "../types";

type QueuedEventType = {
  event: InputCustomerActivityEventType;
  sessionId: string;
  anonymousId?: string;
  attempts: number;
  startsSessionFor?: string;
};

type ActivityQueueOptionsType = {
  collectedEvents: ReadonlySet<string>;
  isCollecting: () => boolean;
  resolvePage: () => VisitedPageType;
  /** Asked for an event that is collected, and only then: being asked keeps the session alive. */
  getSession: (page: VisitedPageType, occurredDate: Date) => SessionType;
};

type EventOriginType = {
  identity: CustomerIdentityType | undefined;
  session: SessionType;
  page: VisitedPageType;
  occurredDate: Date;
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

export function useActivityQueue({ collectedEvents, isCollecting, resolvePage, getSession }: ActivityQueueOptionsType) {
  const { isEnabled } = useModuleSettings(MODULE_ID);
  const encoder = new TextEncoder();

  let queue: QueuedEventType[] = [];
  let currentSessionId: string | undefined;
  let flushTimer: ReturnType<typeof setTimeout> | undefined;

  /** `session_start` only starts the session when it has not started for the visitor yet; any event does that too. */
  function capture(eventName: string, properties?: Record<string, unknown>, options?: CaptureOptionsType): void {
    if (!collectedEvents.has(eventName) || !isCollecting()) {
      return;
    }

    // Read now, not when the batch leaves: the backend drops an event whose session changed in between.
    const identity = getCustomerIdentity(useUser());

    if (!identity && !isEnabled(COLLECT_ANONYMOUS_KEY)) {
      return;
    }

    const serializedProperties = serializeProperties(properties);

    if (serializedProperties === undefined) {
      return;
    }

    const { page = resolvePage(), occurredDate = new Date() } = options ?? {};
    const session = getSession(page, occurredDate);
    const origin: EventOriginType = { identity, session, page, occurredDate };
    const identityKey = getIdentityKey(identity);
    const visitor = { sessionId: session.id, anonymousId: identity ? undefined : getAnonymousId() };

    currentSessionId = session.id;

    if (!isSessionStartedFor(identityKey) && !isSessionStartQueued(session.id, identityKey)) {
      enqueue({
        ...visitor,
        event: createEvent(SESSION_START_EVENT, "{}", origin),
        startsSessionFor: identityKey,
      });
    }

    if (eventName !== SESSION_START_EVENT) {
      enqueue({ ...visitor, event: createEvent(eventName, serializedProperties, origin) });
    }
  }

  function isSessionStartQueued(sessionId: string, identityKey: string): boolean {
    return queue.some((queued) => queued.sessionId === sessionId && queued.startsSessionFor === identityKey);
  }

  function createEvent(
    name: string,
    properties: string,
    { identity, session, page, occurredDate }: EventOriginType,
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
        // The session id travels once per request, not in every event; its last activity is the tracker's own.
        id: undefined,
        last_active_at: undefined,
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
      queue = [];
      return;
    }

    const batch = takeBatch(keepalive);

    if (batch.length) {
      // Only now: a session start dropped with a closed gate is still owed to the visitor. So is the current session's
      // own while only the start of the one before it has left.
      for (const { sessionId, startsSessionFor } of batch) {
        if (startsSessionFor !== undefined && sessionId === currentSessionId) {
          markSessionStartedFor(startsSessionFor);
        }
      }

      for (const request of splitIntoRequests(batch)) {
        void send(request, keepalive);
      }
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

      // The event ids are kept, so a batch the backend did store before the failure is not stored twice.
      const retried = batch
        .map((queued) => ({ ...queued, attempts: queued.attempts + 1 }))
        .filter(({ attempts }) => attempts < MAX_SEND_ATTEMPTS);

      if (retried.length) {
        queue = [...retried, ...queue];
        flushTimer ??= setTimeout(() => flush(), FLUSH_DELAY_MS);
      }
    }
  }

  return { capture, flush };
}
