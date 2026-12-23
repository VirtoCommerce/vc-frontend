import { SESSION_START_EVENT, SESSION_START_STORAGE_KEY } from "./constants";
import { readStored, writeStored } from "./storage";
import type { MomentType } from "./types";

/**
 * The id of a session's `session_start` event. Always the same for a session, so one that is sent again, because its
 * request was lost or gave no answer, is stored once. A guest's session gets a second one as the guest signs in.
 */
export function getSessionStartId(sessionId: string, identity: MomentType["identity"]): string {
  return `${SESSION_START_EVENT}:${sessionId}:${identity ? "user" : "guest"}`;
}

/** Which `session_start` events need no sending any more. */
export function createSessionStarts() {
  // Sent by this page. The request may still be lost, so the next page does not know of them until they are delivered.
  const sentIds = new Set<string>();

  function isSent(startId: string): boolean {
    return sentIds.has(startId) || readStored(SESSION_START_STORAGE_KEY) === startId;
  }

  function markSent(startId: string): void {
    sentIds.add(startId);
  }

  function markLost(startId: string): void {
    sentIds.delete(startId);
  }

  function markDelivered(startId: string): void {
    writeStored(SESSION_START_STORAGE_KEY, startId);
  }

  return { isSent, markSent, markLost, markDelivered };
}
