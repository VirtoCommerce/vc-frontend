import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANONYMOUS_ID_STORAGE_KEY,
  MAX_PATH_LENGTH,
  MAX_UTM_VALUE_LENGTH,
  SESSION_START_STORAGE_KEY,
  SESSION_STORAGE_KEY,
} from "./constants";
import { createVisitSession } from "./session";
import type { CampaignType } from "./arrival";
import type { SessionType, VisitSessionType } from "./session";
import type { MomentType, VisitedPageType } from "./types";

const MINUTE_MS = 60_000;
const TIMEOUT_MS = 30 * MINUTE_MS;

const landing: VisitedPageType = { path: "/catalog", query: {} };
const user: MomentType["identity"] = { userId: "user-1", organizationId: "org-1", isOnBehalf: false };

let timeoutMs = TIMEOUT_MS;
let isGuestCollected = true;
let session: VisitSessionType;

/** What a page load leaves of the one before is what it finds in storage. */
function reloadPage(): void {
  session = createVisitSession({ getTimeoutMs: () => timeoutMs, isGuestCollected: () => isGuestCollected });
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  timeoutMs = TIMEOUT_MS;
  isGuestCollected = true;
  setNavigationType("navigate");
  setReferrer("");
  reloadPage();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function pass(ms: number): void {
  vi.setSystemTime(Date.now() + ms);
}

function momentOn(page: VisitedPageType, occurredDate = new Date()): MomentType {
  return { identity: undefined, occurredDate, page };
}

function getSession(moment: MomentType): SessionType {
  const visit = session.continueSession(moment);

  if (!visit) {
    throw new Error("The session is somebody else's.");
  }

  return visit.session;
}

/** An event collected now. */
function act(page: VisitedPageType = landing): SessionType {
  return getSession(momentOn(page));
}

/** A page load, and the first event collected on it. */
function land(page: VisitedPageType = landing): SessionType {
  session.arrive(momentOn(page));

  return act(page);
}

function setNavigationType(type: NavigationTimingType): void {
  vi.stubGlobal("performance", { getEntriesByType: () => [{ type }] });
}

function setReferrer(value: string): void {
  Object.defineProperty(document, "referrer", { value, configurable: true });
}

function blockStorage(): void {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
}

describe("a visit", () => {
  it("starts a session with the landing page, the campaign and the site the visitor came from", () => {
    setReferrer("https://partner.example/deals?token=secret");

    const started = land({
      path: "/catalog",
      query: { utm_source: "newsletter", utm_campaign: "spring", utm_medium: ["a", "b"], q: "bolt" },
    });

    expect(started.id).toBeTruthy();
    expect(started).toEqual({
      id: started.id,
      lastActiveAt: Date.now(),
      visitor: "",
      start: {
        path: "/catalog",
        referrer: "https://partner.example/deals",
        campaign: { source: "newsletter", medium: "a", campaign: "spring" },
      },
      lastCampaign: { source: "newsletter", medium: "a", campaign: "spring" },
    });
  });

  describe("a campaign value", () => {
    function startWith(query: VisitedPageType["query"]): CampaignType {
      return land({ path: "/catalog", query }).start.campaign;
    }

    it("is stored without NUL and the other control characters", () => {
      expect(startWith({ utm_source: "\u0000news\u0007let\u007Fter\u0085\u009F" }).source).toBe("newsletter");
    });

    it("is stored without bidi marks, zero-width characters and a byte order mark", () => {
      const started = startWith({
        utm_source: "\uFEFFgo\u200Bog\u200Dle",
        utm_campaign: "\u202Espring\u202C\u2066\u200E",
      });

      expect(started).toEqual({ source: "google", campaign: "spring" });
    });

    it("is stored without line and paragraph separators", () => {
      expect(startWith({ utm_source: "news\u2028let\u2029ter" }).source).toBe("newsletter");
    });

    it("is cleaned before it is trimmed", () => {
      expect(startWith({ utm_source: "\u200B google \u200B" }).source).toBe("google");
    });

    it("is cut at its limit after cleaning, without a space left at the cut", () => {
      const started = startWith({
        utm_source: `${"\u200B".repeat(MAX_UTM_VALUE_LENGTH)}${"n".repeat(MAX_UTM_VALUE_LENGTH + 1)}`,
        utm_campaign: `${"a".repeat(MAX_UTM_VALUE_LENGTH - 1)} b`,
      });

      expect(started.source).toBe("n".repeat(MAX_UTM_VALUE_LENGTH));
      expect(started.campaign).toBe("a".repeat(MAX_UTM_VALUE_LENGTH - 1));
    });

    it("is the first one with any text when the parameter is repeated", () => {
      const started = startWith({ utm_source: [null, "", " \u200B ", "\u0000", "newsletter", "other"] });

      expect(started.source).toBe("newsletter");
    });

    it("is trimmed, and not stored when nothing but spaces and invisible characters is left", () => {
      const started = startWith({
        utm_source: "  newsletter\t",
        utm_campaign: " \u00A0\u200B\u3000 ",
        utm_term: [null],
      });

      expect(started).toEqual({ source: "newsletter" });
    });
  });

  it("keeps the session and how it started on the next pages", () => {
    const first = land({ path: "/catalog", query: { utm_source: "newsletter" } });

    expect(act({ path: "/cart", query: { utm_source: "other" } })).toEqual(first);
    expect(land({ path: "/cart", query: { utm_source: "other" } })).toEqual(first);
  });

  it("does not call a page of the storefront itself a referrer", () => {
    setReferrer(`${location.origin}/sign-in`);

    expect(land().start.referrer).toBeUndefined();
  });

  it("cuts a long referrer to the length an event's context has room for", () => {
    setReferrer(`https://click.mailer.example/ls/click/${"a".repeat(4000)}`);

    expect(land().start.referrer).toHaveLength(MAX_PATH_LENGTH);
  });

  it.each([
    "{not json",
    "null",
    '{"start":{"path":"/","campaign":{}}}',
    '{"id":"session-1","visitor":"","start":{"path":"/","campaign":{}}}',
    '{"id":"session-1","visitor":"","lastActiveAt":1}',
    '{"id":"session-1","visitor":"","lastActiveAt":1,"start":{"path":"/"}}',
  ])("starts over when what is stored is not a session: %s", (stored) => {
    vi.setSystemTime(1);
    localStorage.setItem(SESSION_STORAGE_KEY, stored); // nosemgrep: vc-token-in-web-storage -- a broken visit session fixture

    const started = land();

    expect(started).toMatchObject({ start: { path: "/catalog" }, lastActiveAt: Date.now() });
    expect(started.id).toMatch(/^[\da-f-]{36}$/);
  });

  it("keeps one session for the page when storage is not available", () => {
    blockStorage();

    const first = land({ path: "/catalog", query: { utm_source: "newsletter" } });

    expect(first.start).toEqual({ path: "/catalog", campaign: { source: "newsletter" } });
    expect(act({ path: "/cart", query: {} })).toEqual(first);
  });
});

describe("a visit's end", () => {
  beforeEach(() => {
    setReferrer("https://partner.example/deals");
  });

  it("does not come while the pauses between events are no longer than the timeout", () => {
    const first = land();

    pass(TIMEOUT_MS);
    expect(act().id).toBe(first.id);

    pass(TIMEOUT_MS);
    expect(act().id).toBe(first.id);
  });

  it("comes with the first event after a longer pause, which starts a new visit where the visitor is", () => {
    const first = land({ path: "/catalog", query: { utm_source: "newsletter", utm_term: "bolt" } });

    pass(TIMEOUT_MS + 1);
    const second = act({ path: "/cart", query: { utm_source: " \u200Bspring " } });

    expect(second.id).not.toBe(first.id);
    expect(second).toEqual({
      id: second.id,
      lastActiveAt: Date.now(),
      visitor: "",
      start: { path: "/cart", campaign: { source: "spring" } },
      lastCampaign: { source: "spring" },
    });
    expect(act().id).toBe(second.id);
  });

  it("never comes without a timeout", () => {
    timeoutMs = Infinity;
    const first = land();

    pass(TIMEOUT_MS * 1000);

    expect(land().id).toBe(first.id);
  });

  it("is judged by when an event happened, not by when it is reported", () => {
    const first = land();
    const viewedAt = new Date();

    pass(TIMEOUT_MS + 1);

    expect(getSession(momentOn(landing, viewedAt)).id).toBe(first.id);
  });

  it("is not brought forward by an event reported after a later one", () => {
    const first = land();
    const viewedAt = new Date();
    pass(MINUTE_MS);
    act();
    getSession(momentOn(landing, viewedAt));

    pass(TIMEOUT_MS);

    expect(act().id).toBe(first.id);
  });

  it("does not come before its first event: a page none of whose events was collected yet keeps how it was reached", () => {
    session.arrive(momentOn({ path: "/catalog", query: { utm_source: "newsletter" } }));

    pass(TIMEOUT_MS * 2);

    expect(act({ path: "/", query: {} }).start).toEqual({
      path: "/catalog",
      campaign: { source: "newsletter" },
      referrer: "https://partner.example/deals",
    });
  });

  it("is followed on a page load by a visit with that load's landing page, campaign and referrer", () => {
    const first = land();
    pass(TIMEOUT_MS + 1);
    reloadPage();
    setReferrer("https://search.example/results?q=bolt");

    session.arrive(momentOn({ path: "/brands", query: { utm_source: "spring" } }));
    const second = act({ path: "/sign-in", query: {} });

    expect(second.id).not.toBe(first.id);
    expect(second.start).toEqual({
      path: "/brands",
      campaign: { source: "spring" },
      referrer: "https://search.example/results",
    });
  });

  it.each(["reload", "back_forward"] as const)(
    "is followed after a %s by a visit without a referrer, which is the earlier visit's",
    (type) => {
      const first = land();
      pass(TIMEOUT_MS + 1);
      reloadPage();
      setNavigationType(type);

      const second = land();

      expect(first.start.referrer).toBe("https://partner.example/deals");
      expect(second.id).not.toBe(first.id);
      expect(second.start.referrer).toBeUndefined();
    },
  );

  it("leaves the referrer to a page reloaded before any session had it", () => {
    setNavigationType("reload");

    expect(land().start.referrer).toBe("https://partner.example/deals");
  });

  it("comes by the same rule when storage is not available", () => {
    blockStorage();
    const first = land();

    pass(TIMEOUT_MS);
    expect(act().id).toBe(first.id);

    pass(TIMEOUT_MS + 1);
    expect(act().id).not.toBe(first.id);
  });

  it("counts the events storage had no room for", () => {
    const first = land();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    pass(TIMEOUT_MS);
    act();
    pass(TIMEOUT_MS);

    expect(act().id).toBe(first.id);
  });
});

describe("a guest's id", () => {
  function arriveAs(identity?: MomentType["identity"]): void {
    session.arrive({ ...momentOn(landing), identity });
  }

  it("is made when first asked for, and is the same after that, also on the next page", () => {
    arriveAs();
    expect(localStorage.getItem(ANONYMOUS_ID_STORAGE_KEY)).toBeNull();

    const id = session.getAnonymousId();
    reloadPage();
    arriveAs();

    expect(id).toMatch(/^ca_[\da-f-]{36}$/);
    expect(session.getAnonymousId()).toBe(id);
  });

  it("is a new one once somebody has been signed in", () => {
    arriveAs();
    const id = session.getAnonymousId();

    session.changeVisitor("", user);
    expect(localStorage.getItem(ANONYMOUS_ID_STORAGE_KEY)).toBeNull();
    session.changeVisitor("user-1|org-1|", undefined);

    expect(session.getAnonymousId()).toMatch(/^ca_/);
    expect(session.getAnonymousId()).not.toBe(id);
  });

  it("is a new one for a guest who finds the session of a user whose sign-in expired", () => {
    arriveAs(user);
    getSession({ ...momentOn(landing), identity: user });
    // The tab of another visitor made one meanwhile.
    localStorage.setItem(ANONYMOUS_ID_STORAGE_KEY, "ca_other"); // nosemgrep: vc-token-in-web-storage -- a guest id fixture
    reloadPage();

    arriveAs();

    expect(localStorage.getItem(ANONYMOUS_ID_STORAGE_KEY)).toBeNull();
  });

  it("is neither made nor kept in a store that does not collect guests", () => {
    arriveAs();
    session.getAnonymousId();
    isGuestCollected = false;
    reloadPage();

    arriveAs();

    expect(session.getAnonymousId()).toBeUndefined();
    expect(localStorage.getItem(ANONYMOUS_ID_STORAGE_KEY)).toBeNull();
  });

  it("is kept for the page when storage is not available", () => {
    blockStorage();
    arriveAs();

    expect(session.getAnonymousId()).toMatch(/^ca_/);
    expect(session.getAnonymousId()).toBe(session.getAnonymousId());
  });
});

describe("a session that ends as the visitor changes", () => {
  it("leaves nothing of itself in storage", () => {
    session.arrive({ ...momentOn(landing), identity: user });
    getSession({ ...momentOn(landing), identity: user });
    localStorage.setItem(SESSION_START_STORAGE_KEY, "session_start:session-1:user"); // nosemgrep: vc-token-in-web-storage -- the id of an event

    session.changeVisitor("user-1|org-1|", undefined);

    expect(localStorage).toHaveLength(0);
  });
});
