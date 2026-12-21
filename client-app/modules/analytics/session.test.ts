import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PATH_LENGTH, MAX_UTM_VALUE_LENGTH, SESSION_STORAGE_KEY } from "./constants";
import type { LandingType, SessionType } from "./session";

// Loaded anew for every test: the module remembers what it could not store.
let session: typeof import("./session");

const landing: LandingType = { path: "/catalog", query: {} };

beforeEach(async () => {
  vi.resetModules();
  sessionStorage.clear();
  session = await import("./session");
});

afterEach(() => {
  vi.restoreAllMocks();
});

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

describe("getSession", () => {
  beforeEach(() => {
    setReferrer("");
  });

  it("starts a session with the landing page, the campaign and the site the visitor came from", () => {
    setReferrer("https://partner.example/deals?token=secret");

    const started = session.getSession({
      path: "/catalog",
      query: { utm_source: "newsletter", utm_campaign: "spring", utm_medium: ["a", "b"], q: "bolt" },
    });

    expect(started.id).toBeTruthy();
    expect(started).toEqual({
      id: started.id,
      landing_path: "/catalog",
      referrer: "https://partner.example/deals",
      utm_source: "newsletter",
      utm_campaign: "spring",
      utm_medium: "a",
    });
  });

  describe("a campaign value", () => {
    function startWith(query: LandingType["query"]): SessionType {
      return session.getSession({ path: "/catalog", query });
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
    const first = session.getSession({ path: "/catalog", query: { utm_source: "newsletter" } });

    expect(session.getSession({ path: "/cart", query: { utm_source: "other" } })).toEqual(first);
  });

  it("does not call a page of the storefront itself a referrer", () => {
    setReferrer(`${location.origin}/sign-in`);

    expect(session.getSession(landing).referrer).toBeUndefined();
  });

  it("cuts a long referrer to the length an event's context has room for", () => {
    setReferrer(`https://click.mailer.example/ls/click/${"a".repeat(4000)}`);

    expect(session.getSession(landing).referrer).toHaveLength(MAX_PATH_LENGTH);
  });

  it("starts over when what is stored is not a session", () => {
    sessionStorage.setItem(SESSION_STORAGE_KEY, "{not json"); // nosemgrep: vc-token-in-web-storage -- a broken analytics session fixture
    const first = session.getSession(landing);

    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ landing_path: "/" })); // nosemgrep: vc-token-in-web-storage -- a broken analytics session fixture
    const second = session.getSession(landing);

    expect(first.id).toBeTruthy();
    expect(second.id).toBeTruthy();
    expect(second.id).not.toBe(first.id);
  });

  it("keeps one session for the page when storage is not available", () => {
    blockStorage();

    const first = session.getSession({ path: "/catalog", query: { utm_source: "newsletter" } });

    expect(first).toMatchObject({ landing_path: "/catalog", utm_source: "newsletter" });
    expect(session.getSession({ path: "/cart", query: {} })).toEqual(first);
  });
});

describe("isSessionStartedFor", () => {
  it("is true for the identity the session was last started for", () => {
    expect(session.isSessionStartedFor("")).toBe(false);

    session.markSessionStartedFor("");

    expect(session.isSessionStartedFor("")).toBe(true);
    expect(session.isSessionStartedFor("user-1|org-1")).toBe(false);

    session.markSessionStartedFor("user-1|org-1");

    expect(session.isSessionStartedFor("user-1|org-1")).toBe(true);
    expect(session.isSessionStartedFor("")).toBe(false);
  });

  it("remembers it across a reload of the page", async () => {
    session.markSessionStartedFor("user-1|org-1");

    vi.resetModules();
    const reloaded = await import("./session");

    expect(reloaded.isSessionStartedFor("user-1|org-1")).toBe(true);
  });

  it("remembers it for the page when storage is not available", () => {
    blockStorage();

    session.markSessionStartedFor("user-1|org-1");

    expect(session.isSessionStartedFor("user-1|org-1")).toBe(true);
    expect(session.isSessionStartedFor("user-1|org-2")).toBe(false);
  });
});
