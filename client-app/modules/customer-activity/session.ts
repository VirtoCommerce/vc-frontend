import { isEmpty, isEqual, isPlainObject } from "lodash-es";
import { v4 as uuidv4 } from "uuid";
import { Logger } from "@/core/utilities/logger";
import { createAnonymousId } from "./anonymous-id";
import { readArrival, readCampaign } from "./arrival";
import { DEBUG_PREFIX, SESSION_START_STORAGE_KEY, SESSION_STORAGE_KEY } from "./constants";
import { getIdentityKey } from "./identity";
import { readStored, removeStored, writeStored } from "./storage";
import type { ArrivalType, CampaignType } from "./arrival";
import type { MomentType } from "./types";

/** Kept in the browser. What of it is sent with an event is chosen field by field in `useActivityQueue`. */
export type SessionType = {
  id: string;
  /** When its last event happened, in any tab. */
  lastActiveAt: number;
  /** The identity key of the visitor it belongs to, empty for a guest. */
  visitor: string;
  /** How the visit began. */
  start: Omit<ArrivalType, "isReopened">;
  /** The campaign reported last. Differs from the one in `start` once a later one has arrived. */
  lastCampaign: CampaignType;
};

export type VisitType = {
  session: SessionType;
  /** Set once, for a page load that brought another campaign into a session that goes on. */
  laterArrival?: ArrivalType;
};

type VisitSessionOptionsType = {
  getTimeoutMs: () => number;
  isGuestCollected: () => boolean;
};

export type VisitSessionType = ReturnType<typeof createVisitSession>;

/** The visit this tab takes part in: its session, which all tabs share, and the id of a signed-out visitor. */
export function createVisitSession({ getTimeoutMs, isGuestCollected }: VisitSessionOptionsType) {
  const anonymousId = createAnonymousId();

  // How this page load was reached, until a session takes it. Nothing is stored while a gate is closed, so it waits here.
  let arrival: ArrivalType | undefined;

  // The session there was when this tab learned who its visitor is. A guest may go on with that one as they sign in;
  // a guest's session that appears later is another tab's.
  let sessionIdFound: string | undefined;

  // With storage blocked or full, the session is this tab's alone and lasts no longer than the page.
  let sessionWithoutStorage: SessionType | undefined;

  /** For a page load. */
  function arrive({ identity, page }: MomentType): void {
    arrival = readArrival(page, readSession() !== undefined);
    meetVisitor(identity);
  }

  /** For a change of who is signed in on an open page. */
  function changeVisitor(previousVisitor: string, identity: MomentType["identity"]): void {
    if (!isOpenTo(previousVisitor, identity)) {
      arrival = undefined;
    }

    meetVisitor(identity);
  }

  /** The visitor has just been read from the server, so a stored session that is not open to them is over. */
  function meetVisitor(identity: MomentType["identity"]): void {
    const current = readSession();
    const isOver = current !== undefined && !isOpenTo(current.visitor, identity);

    if (isOver) {
      removeSession();
    }

    // Also while somebody is signed in, so that the guest after them gets a new id however they leave.
    if (isOver || identity || !isGuestCollected()) {
      anonymousId.reset();
    }

    sessionIdFound = current?.id;
  }

  /**
   * The browser's session, or a new one once it is over. Keeps the session alive, so call it only for an event that is
   * collected. Reads the storage every time, as any tab may have ended the session. Gives none in a stale tab, where
   * another tab has met somebody else since.
   */
  function continueSession({ identity, occurredDate, page }: MomentType): VisitType | undefined {
    const current = readSession();
    const visitor = getIdentityKey(identity);
    const occurredAt = occurredDate.getTime();

    if (current && current.visitor !== visitor && !(current.visitor === "" && current.id === sessionIdFound)) {
      return undefined;
    }

    const isGoingOn = current !== undefined && !isTimedOut(current, occurredAt, getTimeoutMs());
    // One that starts on an open page has no referrer: the document's is the site the visit before came from.
    const session = isGoingOn
      ? { ...current, visitor, lastActiveAt: Math.max(current.lastActiveAt, occurredAt) }
      : startSession(arrival ?? { path: page.path, campaign: readCampaign(page.query) }, visitor, occurredAt);
    const laterArrival = isGoingOn && arrival && bringsCampaign(arrival, session) ? arrival : undefined;

    arrival = undefined;
    storeSession(session);

    return { session, laterArrival };
  }

  /** Call it once the campaign is reported: until then it is still to be told if the visitor comes with it again. */
  function rememberCampaign(session: SessionType, campaign: CampaignType): void {
    storeSession({ ...session, lastCampaign: campaign });
  }

  /** None in a store that does not collect signed-out visitors. */
  function getAnonymousId(): string | undefined {
    return isGuestCollected() ? anonymousId.get() : undefined;
  }

  function readSession(): SessionType | undefined {
    return parseSession(readStored(SESSION_STORAGE_KEY)) ?? sessionWithoutStorage;
  }

  function storeSession(session: SessionType): void {
    const isStored = writeStored(SESSION_STORAGE_KEY, JSON.stringify(session));

    // A full storage would go on giving the session as it was before.
    if (!isStored) {
      removeSession();
    }

    sessionWithoutStorage = isStored ? undefined : session;
  }

  /** How this page load was reached still waits, if no session has taken it yet: it is not stored. */
  function reset(): void {
    removeSession();
    anonymousId.reset();
  }

  function removeSession(): void {
    sessionWithoutStorage = undefined;
    removeStored(SESSION_STORAGE_KEY);
    removeStored(SESSION_START_STORAGE_KEY);
  }

  return { arrive, changeVisitor, continueSession, rememberCampaign, getAnonymousId, reset };
}

/**
 * A guest's session goes on as they sign in themselves. Any other belongs to one user in one organization, and either
 * to the user or to one operator on their behalf.
 */
function isOpenTo(owner: string, identity: MomentType["identity"]): boolean {
  return owner === getIdentityKey(identity) || (owner === "" && !identity?.operatorName);
}

/** The campaign reported last comes back when a sign-in leads back to its page, or when its link is opened twice. */
function bringsCampaign({ campaign, isReopened }: ArrivalType, { lastCampaign }: SessionType): boolean {
  return !isReopened && !isEmpty(campaign) && !isEqual(campaign, lastCampaign);
}

/** A gap in either direction: with a clock that was ahead and is set right, the session would not end until it catches up. */
function isTimedOut({ lastActiveAt }: SessionType, now: number, timeoutMs: number): boolean {
  return Math.abs(now - lastActiveAt) > timeoutMs;
}

function startSession(
  { path, campaign, referrer }: SessionType["start"],
  visitor: string,
  occurredAt: number,
): SessionType {
  return {
    id: uuidv4(),
    lastActiveAt: occurredAt,
    visitor,
    start: { path, campaign, referrer },
    lastCampaign: campaign,
  };
}

function parseSession(json: string | null): SessionType | undefined {
  try {
    const session = JSON.parse(json ?? "null") as unknown;

    return isSession(session) ? session : undefined;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "stored session not parsed", e);
    return undefined;
  }
}

function isSession(value: unknown): value is SessionType {
  const session = value as Partial<SessionType> | null;

  return (
    typeof session?.id === "string" &&
    typeof session.lastActiveAt === "number" &&
    typeof session.visitor === "string" &&
    typeof session.start?.path === "string" &&
    isPlainObject(session.start.campaign)
  );
}
