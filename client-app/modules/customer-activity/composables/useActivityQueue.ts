import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { globals } from "@/core/globals";
import { Logger } from "@/core/utilities/logger";
import { useUser } from "@/shared/account/composables/useUser";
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
import { createId } from "../utils";
import type { InputCustomerActivityEventType } from "../api/graphql/types";
import type { CustomerIdentityType } from "../identity";
import type { SessionType } from "../session";
import type { CaptureOptionsType } from "../types";

type QueuedEventType = { event: InputCustomerActivityEventType; attempts: number; startsSessionFor?: string };

type ActivityQueueOptionsType = {
  collectedEvents: ReadonlySet<string>;
  isCollecting: () => boolean;
  resolvePagePath: () => string;
  getSession: () => SessionType;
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

export function useActivityQueue({
  collectedEvents,
  isCollecting,
  resolvePagePath,
  getSession,
}: ActivityQueueOptionsType) {
  const { isEnabled } = useModuleSettings(MODULE_ID);
  const encoder = new TextEncoder();

  let queue: QueuedEventType[] = [];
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

    const identityKey = getIdentityKey(identity);

    if (!isSessionStartedFor(identityKey) && !queue.some(({ startsSessionFor }) => startsSessionFor === identityKey)) {
      enqueue(createEvent(SESSION_START_EVENT, "{}", identity, options), identityKey);
    }

    if (eventName !== SESSION_START_EVENT) {
      enqueue(createEvent(eventName, serializedProperties, identity, options));
    }
  }

  function createEvent(
    name: string,
    properties: string,
    identity: CustomerIdentityType | undefined,
    options?: CaptureOptionsType,
  ): InputCustomerActivityEventType {
    return {
      id: createId(),
      name,
      occurredDate: (options?.occurredDate ?? new Date()).toISOString(),
      userId: identity?.userId ?? "",
      organizationId: identity?.organizationId ?? "",
      properties,
      context: JSON.stringify({
        ...getSession(),
        // The session id travels once per request, not in every event.
        id: undefined,
        path: options?.path ?? resolvePagePath(),
        language: navigator.language,
        screen: `${screen.width}x${screen.height}`,
      }),
    };
  }

  function enqueue(event: InputCustomerActivityEventType, startsSessionFor?: string): void {
    queue.push({ event, attempts: 0, startsSessionFor });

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
      // Only now: a session start dropped with a closed gate is still owed to the visitor.
      for (const { startsSessionFor } of batch) {
        if (startsSessionFor !== undefined) {
          markSessionStartedFor(startsSessionFor);
        }
      }

      void send(batch, keepalive);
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
    const isAuthenticated = batch.some(({ event }) => event.userId);

    try {
      await pushCustomerActivityEvents(
        {
          storeId: globals.storeId,
          sessionId: getSession().id,
          anonymousId: isAuthenticated ? undefined : globals.userId,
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
