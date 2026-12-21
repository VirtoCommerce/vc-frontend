import { Logger } from "@/core/utilities/logger";
import {
  DEBUG_PREFIX,
  MAX_PATH_LENGTH,
  MAX_UTM_VALUE_LENGTH,
  SESSION_IDENTITY_STORAGE_KEY,
  SESSION_STORAGE_KEY,
} from "./constants";
import { createId } from "./utils";
import type { LocationQuery } from "vue-router";

/** How the visitor arrived. Read once, when the session starts: a later page would describe the site itself. */
export type SessionType = {
  id: string;
  landing_path: string;
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
};

export type LandingType = { path: string; query: LocationQuery };

// With storage blocked the session lives as long as the page does, which still groups the events of that page.
let sessionWithoutStorage: SessionType | undefined;
let startedIdentityKey: string | undefined;

const UTM_NAMES = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

// A bidi mark or a zero-width space would make `google` a second source; the backend stores U+2028/U+2029 as six characters.
const UNPRINTABLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/** One session per tab, in session storage, so it survives the reload a sign-in or an organization switch makes. */
export function getSession(landing: LandingType): SessionType {
  const stored = readSession() ?? sessionWithoutStorage;

  if (stored) {
    return stored;
  }

  const session = startSession(landing);

  try {
    // nosemgrep: vc-token-in-web-storage -- an analytics visit id and its landing data, no credential
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "session kept in memory only", e);
    sessionWithoutStorage = session;
  }

  return session;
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

function startSession({ path, query }: LandingType): SessionType {
  const session: SessionType = {
    id: createId(),
    landing_path: path,
    referrer: getExternalReferrer(),
  };

  for (const name of UTM_NAMES) {
    const value = readUtmValue(query[name]);

    if (value) {
      session[name] = value;
    }
  }

  return session;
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
