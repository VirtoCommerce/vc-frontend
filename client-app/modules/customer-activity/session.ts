import { v4 as uuidv4 } from "uuid";
import { Logger } from "@/core/utilities/logger";
import {
  DEBUG_PREFIX,
  MAX_PATH_LENGTH,
  MAX_UTM_VALUE_LENGTH,
  SESSION_START_EVENT,
  SESSION_START_STORAGE_KEY,
  SESSION_STORAGE_KEY,
} from "./constants";
import { getIdentityKey } from "./identity";
import type { MomentType, VisitedPageType } from "./types";
import type { LocationQuery } from "vue-router";

/** How the visitor arrived. Read once, when the session starts: a later page would describe the site itself. */
export type SessionType = {
  id: string;
  /** When its last collected event happened. Without it the session waits for its first event, however long. */
  last_active_at?: number;
  /** Who it belongs to, as an identity key: empty for a guest. */
  visitor?: string;
  landing_path: string;
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
};

// With storage blocked the session lives no longer than the page does, which still groups the events of that page.
let sessionWithoutStorage: SessionType | undefined;
const sentStartIds = new Set<string>();

const UTM_NAMES = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

// A bidi mark or a zero-width space would make `google` a second source; the backend stores U+2028/U+2029 as six characters.
const UNPRINTABLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/**
 * For a page load, which is an arrival: unless the tab's session goes on, one starts from where the visit landed.
 * One session per tab, in session storage, so it survives the reload a sign-in makes.
 */
export function openSession(landing: MomentType, timeoutMs: number): void {
  const hadSession = readSession() !== undefined;

  storeSession(
    resumeSession(landing, timeoutMs, () => (hadSession && isPageReopened() ? undefined : getExternalReferrer())),
  );
}

/** For a change of who is signed in on an open page: a sign-out ends the session also where no guest is collected. */
export function changeVisitor(moment: MomentType, timeoutMs: number): void {
  storeSession(resumeSession(moment, timeoutMs));
}

/** The session of an event that is being collected, kept alive by it. */
export function continueSession(moment: MomentType, timeoutMs: number): SessionType {
  const occurredAt = moment.occurredDate.getTime();
  const session = resumeSession(moment, timeoutMs);
  // A page view can be reported after the events that followed it.
  const active = { ...session, last_active_at: Math.max(session.last_active_at ?? occurredAt, occurredAt) };

  storeSession(active);

  return active;
}

/**
 * The tab's session, or a new one once it is over. One that starts on an open page has no referrer: the document's tells
 * how the visit before it arrived.
 */
function resumeSession(
  { identity, occurredDate, page }: MomentType,
  timeoutMs: number,
  readReferrer?: () => string | undefined,
): SessionType {
  const current = readSession();
  const visitor = getIdentityKey(identity);
  const isGoingOn = current && !isTimedOut(current, occurredDate.getTime(), timeoutMs) && isOpenTo(current, visitor);

  return { ...(isGoingOn ? current : startSession(page, readReferrer?.())), visitor };
}

function isTimedOut({ last_active_at }: SessionType, now: number, timeoutMs: number): boolean {
  return last_active_at !== undefined && now - last_active_at > timeoutMs;
}

/** A guest's session goes on as they sign in. That of a signed-in user is theirs alone, and of one organization. */
function isOpenTo({ visitor: owner }: SessionType, visitor: string): boolean {
  return !owner || owner === visitor;
}

/**
 * The same whenever it is asked for: a start sent again, because its request was lost or gave no answer, is stored once.
 * A session has two at most, as only a guest's goes on when who is signed in changes.
 */
export function getSessionStartId(sessionId: string, identity: MomentType["identity"]): string {
  return `${SESSION_START_EVENT}:${sessionId}:${identity ? "user" : "guest"}`;
}

export function isSessionStartSent(startId: string): boolean {
  if (sentStartIds.has(startId)) {
    return true;
  }

  try {
    return sessionStorage.getItem(SESSION_START_STORAGE_KEY) === startId;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "delivered session start not read", e);
    return false;
  }
}

/** Handed to a request, which may still be lost: this page sends it no more, the next one does unless it was delivered. */
export function markSessionStartSent(startId: string): void {
  sentStartIds.add(startId);
}

export function markSessionStartDelivered(startId: string): void {
  try {
    // nosemgrep: vc-token-in-web-storage -- the id of an event, no credential
    sessionStorage.setItem(SESSION_START_STORAGE_KEY, startId);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "delivered session start kept in memory only", e);
  }
}

export function markSessionStartLost(startId: string): void {
  sentStartIds.delete(startId);
}

function readSession(): SessionType | undefined {
  // First: storage that is full still gives the session as it was when the last write went through.
  if (sessionWithoutStorage) {
    return sessionWithoutStorage;
  }

  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY) ?? "null") as Partial<SessionType> | null;

    if (typeof session?.id === "string" && typeof session.landing_path === "string") {
      return session as SessionType;
    }

    return undefined;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "stored session not read", e);
    return undefined;
  }
}

function storeSession(session: SessionType): void {
  try {
    // nosemgrep: vc-token-in-web-storage -- a visit id and its landing data, no credential
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    sessionWithoutStorage = undefined;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "session kept in memory only", e);
    sessionWithoutStorage = session;
  }
}

function startSession({ path, query }: VisitedPageType, referrer?: string): SessionType {
  const session: SessionType = { id: uuidv4(), landing_path: path, referrer };

  for (const name of UTM_NAMES) {
    const value = readUtmValue(query[name]);

    if (value) {
      session[name] = value;
    }
  }

  return session;
}

/** By a reload or the back button, both of which keep the referrer the page was first opened with. */
function isPageReopened(): boolean {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];

  return navigation?.type === "reload" || navigation?.type === "back_forward";
}

function readUtmValue(value: LocationQuery[string] | undefined): string | undefined {
  for (const candidate of Array.isArray(value) ? value : [value]) {
    const cleaned = (candidate ?? "").replace(UNPRINTABLE_CHARACTERS, "").trim();

    if (cleaned) {
      return cleaned.slice(0, MAX_UTM_VALUE_LENGTH).trimEnd();
    }
  }

  return undefined;
}

/** Origin and path only: a query string of another site is not ours to store. */
function getExternalReferrer(): string | undefined {
  if (!document.referrer) {
    return undefined;
  }

  try {
    const referrer = new URL(document.referrer);

    if (referrer.origin === location.origin) {
      return undefined;
    }

    return `${referrer.origin}${referrer.pathname}`.slice(0, MAX_PATH_LENGTH);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "referrer not read", e);
    return undefined;
  }
}
