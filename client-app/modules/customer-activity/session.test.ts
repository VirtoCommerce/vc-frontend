import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PATH_LENGTH, MAX_UTM_VALUE_LENGTH, SESSION_STORAGE_KEY } from "./constants";
import type { SessionType } from "./session";
import type { MomentType, VisitedPageType } from "./types";

const MINUTE_MS = 60_000;
const TIMEOUT_MS = 30 * MINUTE_MS;

// Loaded anew for every test: the module remembers what it could not store.
let session: typeof import("./session");

const landing: VisitedPageType = { path: "/catalog", query: {} };

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  localStorage.clear();
  session = await import("./session");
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

function getSession(moment: MomentType, timeoutMs = TIMEOUT_MS): SessionType {
  const visit = session.continueSession(moment, timeoutMs);

  if (!visit) {
    throw new Error("The session is somebody else's.");
  }

  return visit.session;
}

/** An event collected now. */
function act(page: VisitedPageType = landing, timeoutMs = TIMEOUT_MS): SessionType {
  return getSession(momentOn(page), timeoutMs);
}

/** A page load, and the first event collected on it. */
function land(page: VisitedPageType = landing, timeoutMs = TIMEOUT_MS): SessionType {
  session.arrive(momentOn(page));

  return act(page, timeoutMs);
}

async function reloadPage(): Promise<void> {
  vi.resetModules();
  session = await import("./session");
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
  beforeEach(() => {
    setReferrer("");
  });

  it("starts a session with the landing page, the campaign and the site the visitor came from", () => {
    setReferrer("https://partner.example/deals?token=secret");

    const started = land({
      path: "/catalog",
      query: { utm_source: "newsletter", utm_campaign: "spring", utm_medium: ["a", "b"], q: "bolt" },
    });

    expect(started.id).toBeTruthy();
    expect(started).toEqual({
      id: started.id,
      last_active_at: Date.now(),
      visitor: "",
      landing_path: "/catalog",
      referrer: "https://partner.example/deals",
      last_campaign: { source: "newsletter", medium: "a", campaign: "spring" },
      utm_source: "newsletter",
      utm_campaign: "spring",
      utm_medium: "a",
    });
  });

  describe("a campaign value", () => {
    function startWith(query: VisitedPageType["query"]): SessionType {
      return land({ path: "/catalog", query });
    }

    it("is stored without NUL and the other control characters", () => {
      expect(startWith({ utm_source: "\u0000news\u0007let\u007Fter\u0085\u009F" }).utm_source).toBe("newsletter");
    });

    it("is stored without bidi marks, zero-width characters and a byte order mark", () => {
      const started = startWith({
        utm_source: "\uFEFFgo\u200Bog\u200Dle",
        utm_campaign: "\u202Espring\u202C\u2066\u200E",
      });

      expect(started).toMatchObject({ utm_source: "google", utm_campaign: "spring" });
    });

    it("is stored without line and paragraph separators", () => {
      expect(startWith({ utm_source: "news\u2028let\u2029ter" }).utm_source).toBe("newsletter");
    });

    it("is cleaned before it is trimmed", () => {
      expect(startWith({ utm_source: "\u200B google \u200B" }).utm_source).toBe("google");
    });

    it("is cut at its limit after cleaning, without a space left at the cut", () => {
      const started = startWith({
        utm_source: `${"\u200B".repeat(MAX_UTM_VALUE_LENGTH)}${"n".repeat(MAX_UTM_VALUE_LENGTH + 1)}`,
        utm_campaign: `${"a".repeat(MAX_UTM_VALUE_LENGTH - 1)} b`,
      });

      expect(started.utm_source).toBe("n".repeat(MAX_UTM_VALUE_LENGTH));
      expect(started.utm_campaign).toBe("a".repeat(MAX_UTM_VALUE_LENGTH - 1));
    });

    it("is the first one with any text when the parameter is repeated", () => {
      const started = startWith({ utm_source: [null, "", " \u200B ", "\u0000", "newsletter", "other"] });

      expect(started.utm_source).toBe("newsletter");
    });

    it("is trimmed, and not stored when nothing but spaces and invisible characters is left", () => {
      const started = startWith({
        utm_source: "  newsletter\t",
        utm_campaign: " \u00A0\u200B\u3000 ",
        utm_term: [null],
      });

      expect(started.utm_source).toBe("newsletter");
      expect(started).not.toHaveProperty("utm_campaign");
      expect(started).not.toHaveProperty("utm_term");
    });
  });

  it("keeps the session and how it started on the next pages", () => {
    const first = land({ path: "/catalog", query: { utm_source: "newsletter" } });

    expect(act({ path: "/cart", query: { utm_source: "other" } })).toEqual(first);
    expect(land({ path: "/cart", query: { utm_source: "other" } })).toEqual(first);
  });

  it("does not call a page of the storefront itself a referrer", () => {
    setReferrer(`${location.origin}/sign-in`);

    expect(land().referrer).toBeUndefined();
  });

  it("cuts a long referrer to the length an event's context has room for", () => {
    setReferrer(`https://click.mailer.example/ls/click/${"a".repeat(4000)}`);

    expect(land().referrer).toHaveLength(MAX_PATH_LENGTH);
  });

  it.each(["{not json", "null", '{"landing_path":"/"}', '{"id":"session-1","landing_path":"/","visitor":""}'])(
    "starts over when what is stored is not a session: %s",
    (stored) => {
      localStorage.setItem(SESSION_STORAGE_KEY, stored); // nosemgrep: vc-token-in-web-storage -- a broken visit session fixture

      const started = land();

      expect(started).toMatchObject({ landing_path: "/catalog", last_active_at: Date.now() });
      expect(started.id).toMatch(/^[\da-f-]{36}$/);
    },
  );

  it("keeps one session for the page when storage is not available", () => {
    blockStorage();

    const first = land({ path: "/catalog", query: { utm_source: "newsletter" } });

    expect(first).toMatchObject({ landing_path: "/catalog", utm_source: "newsletter" });
    expect(act({ path: "/cart", query: {} })).toEqual(first);
  });
});

describe("a visit's end", () => {
  beforeEach(() => {
    setReferrer("https://partner.example/deals");
    setNavigationType("navigate");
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
      last_active_at: Date.now(),
      visitor: "",
      landing_path: "/cart",
      last_campaign: { source: "spring" },
      utm_source: "spring",
    });
    expect(act().id).toBe(second.id);
  });

  it("never comes without a timeout", () => {
    const first = land(landing, Infinity);

    pass(TIMEOUT_MS * 1000);

    expect(land(landing, Infinity).id).toBe(first.id);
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

    expect(act({ path: "/", query: {} })).toMatchObject({
      landing_path: "/catalog",
      utm_source: "newsletter",
      referrer: "https://partner.example/deals",
    });
  });

  it("is followed on a page load by a visit with that load's landing page, campaign and referrer", async () => {
    const first = land();
    pass(TIMEOUT_MS + 1);
    await reloadPage();
    setReferrer("https://search.example/results?q=bolt");

    session.arrive(momentOn({ path: "/brands", query: { utm_source: "spring" } }));
    const second = act({ path: "/sign-in", query: {} });

    expect(second.id).not.toBe(first.id);
    expect(second).toMatchObject({
      landing_path: "/brands",
      utm_source: "spring",
      referrer: "https://search.example/results",
    });
  });

  it.each(["reload", "back_forward"] as const)(
    "is followed after a %s by a visit without a referrer, which is the earlier visit's",
    async (type) => {
      const first = land();
      pass(TIMEOUT_MS + 1);
      await reloadPage();
      setNavigationType(type);

      const second = land();

      expect(first.referrer).toBe("https://partner.example/deals");
      expect(second.id).not.toBe(first.id);
      expect(second.referrer).toBeUndefined();
    },
  );

  it("leaves the referrer to a page reloaded before any session had it", () => {
    setNavigationType("reload");

    expect(land().referrer).toBe("https://partner.example/deals");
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

describe("a session start", () => {
  const user: MomentType["identity"] = { userId: "user-1", organizationId: "org-1", isOnBehalf: false };

  it("has the same id whenever it is asked for, and one of its own per session and for its guest", () => {
    const startId = session.getSessionStartId("session-1", user);

    expect(session.getSessionStartId("session-1", user)).toBe(startId);
    expect(session.getSessionStartId("session-1", undefined)).not.toBe(startId);
    expect(session.getSessionStartId("session-2", user)).not.toBe(startId);
  });

  it("is sent once by a page, until it is lost", () => {
    const startId = session.getSessionStartId("session-1", user);
    expect(session.isSessionStartSent(startId)).toBe(false);

    session.markSessionStartSent(startId);
    expect(session.isSessionStartSent(startId)).toBe(true);

    session.markSessionStartLost(startId);
    expect(session.isSessionStartSent(startId)).toBe(false);
  });

  it("is sent again by the next page unless it was delivered", async () => {
    const startId = session.getSessionStartId("session-1", user);
    session.markSessionStartSent(startId);
    await reloadPage();
    expect(session.isSessionStartSent(startId)).toBe(false);

    session.markSessionStartSent(startId);
    session.markSessionStartDelivered(startId);
    await reloadPage();
    expect(session.isSessionStartSent(startId)).toBe(true);
  });

  it("is remembered for the page when storage is not available", () => {
    blockStorage();
    const startId = session.getSessionStartId("session-1", user);

    session.markSessionStartSent(startId);
    session.markSessionStartDelivered(startId);

    expect(session.isSessionStartSent(startId)).toBe(true);
    expect(session.isSessionStartSent(session.getSessionStartId("session-2", user))).toBe(false);
  });
});
