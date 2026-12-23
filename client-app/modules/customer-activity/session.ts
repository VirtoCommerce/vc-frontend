import { isEmpty, isEqual } from "lodash-es";
import { v4 as uuidv4 } from "uuid";
import { Logger } from "@/core/utilities/logger";
import { resetAnonymousId } from "./anonymous-id";
import { readArrival, readCampaign } from "./arrival";
import { DEBUG_PREFIX, SESSION_START_EVENT, SESSION_START_STORAGE_KEY, SESSION_STORAGE_KEY } from "./constants";
import { getIdentityKey } from "./identity";
import type { ArrivalType, CampaignType } from "./arrival";
import type { MomentType } from "./types";

/** How the visitor arrived. Read once, when the session starts: a later page would describe the site itself. */
export type SessionType = {
  id: string;
  /** When its last event happened, in any tab. */
  last_active_at: number;
  /** Who it belongs to, as an identity key: empty for a guest. */
  visitor: string;
  landing_path: string;
  referrer?: string;
  /** The one told last, which the `utm_*` below, those of the start, are not once another was told. */
  last_campaign: CampaignType;
} & { [K in keyof CampaignType as `utm_${K}`]: string };

export type VisitType = {
  session: SessionType;
  /** Of a page load that brought another campaign into a session that goes on. Given once. */
  laterArrival?: ArrivalType;
};

/** Of this page load, until a session takes it. While a gate is closed it waits here: nothing is stored then. */
let arrival: ArrivalType | undefined;

/** Found as this tab met its visitor. A guest's among them is theirs to go on with; one that comes later is not. */
let sessionIdFound: string | undefined;

// With storage blocked or full the session is this tab's alone, and lasts no longer than the page does.
let sessionWithoutStorage: SessionType | undefined;
const sentStartIds = new Set<string>();

export function arrive({ identity, page }: MomentType): void {
  arrival = readArrival(page, readSession() !== undefined);
  meetVisitor(identity);
}

/** For a change of who is signed in on an open page. */
export function changeVisitor(previousVisitor: string, identity: MomentType["identity"]): void {
  if (!isOpenTo(previousVisitor, identity)) {
    arrival = undefined;
  }

  meetVisitor(identity);
}

/**
 * Whoever is here now has just been read from the server, so a session that is not open to them is over: also while a
 * gate is closed, when no other could replace it.
 */
function meetVisitor(identity: MomentType["identity"]): void {
  const current = readSession();

  if (current && !isOpenTo(current.visitor, identity)) {
    removeSession();
    resetAnonymousId();
    sessionIdFound = undefined;
    return;
  }

  sessionIdFound = current?.id;
}

/**
 * A guest's session goes on as they sign in themselves. Any other is one user's, for one organization, and either their
 * own or an operator's on their behalf.
 */
function isOpenTo(owner: string, identity: MomentType["identity"]): boolean {
  return owner === getIdentityKey(identity) || (owner === "" && !identity?.isOnBehalf);
}

/**
 * The browser's session, for an event that is being collected and keeps it alive, or a new one once it is over. Read
 * every time, as any tab may have ended it. None when another tab has met somebody else since: this one is stale.
 */
export function continueSession(moment: MomentType, timeoutMs: number): VisitType | undefined {
  const { identity, occurredDate, page } = moment;
  const current = readSession();
  const visitor = getIdentityKey(identity);
  const occurredAt = occurredDate.getTime();

  if (current && current.visitor !== visitor && !(current.visitor === "" && current.id === sessionIdFound)) {
    Logger.debug(DEBUG_PREFIX, "not recorded: another tab has met another visitor since");
    return undefined;
  }

  const isGoingOn = current !== undefined && !isTimedOut(current, occurredAt, timeoutMs);
  const session = isGoingOn
    ? { ...current, visitor, last_active_at: Math.max(current.last_active_at, occurredAt) }
    : startSession(arrival ?? { path: page.path, campaign: readCampaign(page.query) }, visitor, occurredAt);
  const laterArrival = isGoingOn && arrival && bringsCampaign(arrival, session) ? arrival : undefined;

  arrival = undefined;
  storeSession(session);

  return { session, laterArrival };
}

/** The one told last is met again when a sign-in leads back to the page it was on, or its link is opened twice. */
function bringsCampaign({ campaign, isReopened }: ArrivalType, { last_campaign }: SessionType): boolean {
  return !isReopened && !isEmpty(campaign) && !isEqual(campaign, last_campaign);
}

/** Once it is told, and not before: one that a guest who is not collected came with is told if they come with it again. */
export function rememberCampaign(session: SessionType, campaign: CampaignType): void {
  storeSession({ ...session, last_campaign: campaign });
}

/** By a gap either way: a clock that was ahead and is set right would keep the session alive until it catches up. */
function isTimedOut({ last_active_at }: SessionType, now: number, timeoutMs: number): boolean {
  return Math.abs(now - last_active_at) > timeoutMs;
}

/** One that starts on an open page has no referrer: the document's tells how the visit before it arrived. */
function startSession(
  { path, campaign, referrer }: Pick<ArrivalType, "path" | "campaign" | "referrer">,
  visitor: string,
  occurredAt: number,
): SessionType {
  const utm = Object.fromEntries(Object.entries(campaign).map(([field, value]) => [`utm_${field}`, value]));

  return {
    id: uuidv4(),
    last_active_at: occurredAt,
    visitor,
    landing_path: path,
    referrer,
    last_campaign: campaign,
    ...utm,
  };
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
    return localStorage.getItem(SESSION_START_STORAGE_KEY) === startId;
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
    localStorage.setItem(SESSION_START_STORAGE_KEY, startId);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "delivered session start kept in memory only", e);
  }
}

export function markSessionStartLost(startId: string): void {
  sentStartIds.delete(startId);
}

function readSession(): SessionType | undefined {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "null") as unknown;

    if (isSession(session)) {
      return session;
    }
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "stored session not read", e);
  }

  return sessionWithoutStorage;
}

function isSession(value: unknown): value is SessionType {
  const session = value as Partial<SessionType> | null;

  return (
    typeof session?.id === "string" &&
    typeof session.last_active_at === "number" &&
    typeof session.visitor === "string" &&
    typeof session.landing_path === "string"
  );
}

function storeSession(session: SessionType): void {
  try {
    // nosemgrep: vc-token-in-web-storage -- a visit id and its landing data, no credential
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    sessionWithoutStorage = undefined;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "session kept in memory only", e);
    // Full storage would go on giving the session as it was before.
    removeSession();
    sessionWithoutStorage = session;
  }
}

function removeSession(): void {
  sessionWithoutStorage = undefined;

  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(SESSION_START_STORAGE_KEY);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "session not removed", e);
  }
}
