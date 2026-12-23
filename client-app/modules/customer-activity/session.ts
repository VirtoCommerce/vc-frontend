import { Logger } from "@/core/utilities/logger";
import {
  DEBUG_PREFIX,
  MAX_PATH_LENGTH,
  MAX_UTM_VALUE_LENGTH,
  SESSION_IDENTITY_STORAGE_KEY,
  SESSION_STORAGE_KEY,
} from "./constants";
import { createId } from "./utils";
import type { VisitedPageType } from "./types";
import type { LocationQuery } from "vue-router";

/** How the visitor arrived. Read once, when the session starts: a later page would describe the site itself. */
export type SessionType = {
  id: string;
  /** When its last collected event happened. Without it the session waits for its first event, however long. */
  last_active_at?: number;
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
let startedIdentityKey: string | undefined;

const UTM_NAMES = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

// A bidi mark or a zero-width space would make `google` a second source; the backend stores U+2028/U+2029 as six characters.
const UNPRINTABLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/**
 * For a page load, which is an arrival: unless the tab's session goes on, one starts from where the visit landed.
 * One session per tab, in session storage, so it survives the reload a sign-in or an organization switch makes.
 */
export function openSession(landing: VisitedPageType, timeoutMs: number): void {
  const previous = readSession();

  if (previous && !isOver(previous, Date.now(), timeoutMs)) {
    return;
  }

  storeSession(startSession(landing, previous && isPageReopened() ? undefined : getExternalReferrer()));
}

/**
 * The session of an event that is being collected, kept alive by it. After a longer pause than the timeout a new one
 * starts from the event's page, with no referrer: the document's tells how the visit before the pause arrived.
 */
export function continueSession(page: VisitedPageType, occurredDate: Date, timeoutMs: number): SessionType {
  const occurredAt = occurredDate.getTime();
  const current = readSession();
  const session = current && !isOver(current, occurredAt, timeoutMs) ? current : startSession(page);
  // A page view can be reported after the events that followed it.
  const active = { ...session, last_active_at: Math.max(session.last_active_at ?? occurredAt, occurredAt) };

  storeSession(active);

  return active;
}

function isOver({ last_active_at }: SessionType, now: number, timeoutMs: number): boolean {
  return last_active_at !== undefined && now - last_active_at > timeoutMs;
}

export function isSessionStartedFor(identityKey: string): boolean {
  if (startedIdentityKey === identityKey) {
    return true;
  }

  try {
    return sessionStorage.getItem(SESSION_IDENTITY_STORAGE_KEY) === identityKey;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "session identity not read", e);
    return false;
  }
}

export function markSessionStartedFor(identityKey: string): void {
  startedIdentityKey = identityKey;

  try {
    // nosemgrep: vc-token-in-web-storage -- the user and organization ids of the visit, no credential
    sessionStorage.setItem(SESSION_IDENTITY_STORAGE_KEY, identityKey);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "session identity kept in memory only", e);
  }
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
  forgetSessionStart();

  const session: SessionType = { id: createId(), landing_path: path, referrer };

  for (const name of UTM_NAMES) {
    const value = readUtmValue(query[name]);

    if (value) {
      session[name] = value;
    }
  }

  return session;
}

function forgetSessionStart(): void {
  startedIdentityKey = undefined;

  try {
    sessionStorage.removeItem(SESSION_IDENTITY_STORAGE_KEY);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "session identity not removed", e);
  }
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
