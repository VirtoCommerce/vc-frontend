import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { ANONYMOUS_ID_STORAGE_KEY, COLLECT_ANONYMOUS_KEY, ENABLED_KEY, FLUSH_DELAY_MS } from "./constants";
import type { InputPushCustomerActivityEventsType } from "./api/graphql/types";
import type { InitOptionsType } from "./types";
import type { CartType, Product } from "@/core/api/graphql/types";
import type { useAnalytics } from "@/core/composables/useAnalytics";
import type { Router } from "vue-router";

/** The module as a page runs it: `init`, the bus, the router, the queue and the session. Only the network is not real. */

type VisitorType = { userId: string; organizationId: string } | undefined;

type SentEventType = {
  id: string;
  name: string;
  sessionId: string;
  anonymousId?: string;
  userId: string;
  organizationId: string;
  occurredDate: string;
  context: Record<string, string>;
};

const ALICE: VisitorType = { userId: "alice", organizationId: "org-1" };
const BOB: VisitorType = { userId: "bob", organizationId: "org-1" };

const hoisted = vi.hoisted(() => ({
  pushMock: vi.fn(),
  queryMock: vi.fn(),
  settings: new Map<string, unknown>(),
  globals: { storeId: "store-1", userId: "", currencyCode: "USD" },
  visitor: {} as Record<"isAuthenticated" | "user" | "organization", { value: unknown }>,
}));

vi.mock("./api/graphql/mutations/pushCustomerActivityEvents", () => ({
  pushCustomerActivityEvents: hoisted.pushMock,
}));

vi.mock("@/core/api/graphql/client", () => ({
  apolloClient: { query: hoisted.queryMock },
}));

vi.mock("@/core/constants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/constants")>()),
  IS_DEVELOPMENT: false,
}));

vi.mock("@/core/globals", () => ({ globals: hoisted.globals }));

vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({ currentCurrency: { value: { code: "USD" } } }),
}));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({
    isEnabled: (key: string) => hoisted.settings.get(key) === true,
    getSettingValue: (key: string) => hoisted.settings.get(key),
  }),
}));

vi.mock("@/shared/account/composables/useUser", () => ({ useUser: () => hoisted.visitor }));

vi.mock("@/shared/layout/composables/usePageLayout", () => ({
  getSlugRoutePermalink: (route: { name?: unknown; path: string }) =>
    route.name === "Matcher" ? route.path.slice(1) : undefined,
}));

const Page = { template: "<div />" };

let bus: ReturnType<typeof useAnalytics>;
let listeners: [EventTarget, string, EventListenerOrEventListenerObject][] = [];

function buildRouter(landingLocation: string): Router {
  const history = createMemoryHistory();
  history.replace(landingLocation);

  return createRouter({
    history,
    routes: [
      { path: "/", name: "Home", component: Page },
      { path: "/cart", name: "Cart", component: Page },
      { path: "/sign-in", name: "SignIn", component: Page },
      { path: "/:pathMatch(.*)*", name: "Matcher", component: Page },
    ],
  });
}

function setVisitor(visitor: VisitorType): void {
  hoisted.visitor.user.value = { id: visitor?.userId ?? "guest-1" };
  hoisted.visitor.organization.value = visitor ? { id: visitor.organizationId } : null;
  hoisted.visitor.isAuthenticated.value = !!visitor;
}

/** A page load up to the end of the first navigation: every module anew, the browser's storage as it was. */
async function land(path: string, visitor: VisitorType, options?: InitOptionsType): Promise<Router> {
  leave();
  vi.resetModules();
  hoisted.visitor = { isAuthenticated: ref(false), user: ref({ id: "" }), organization: ref(null) };
  hoisted.globals.userId = visitor?.userId ?? "guest-1";
  setVisitor(visitor);
  const router = buildRouter(path);
  bus = (await import("@/core/composables/useAnalytics")).useAnalytics();
  const { init } = await import("./index");
  init(router, options);
  await router.push(path);

  return router;
}

async function startTracker(): Promise<void> {
  await vi.dynamicImportSettled();
  await vi.advanceTimersByTimeAsync(0);
}

async function load(path: string, visitor: VisitorType, options?: InitOptionsType): Promise<Router> {
  const router = await land(path, visitor, options);
  await startTracker();

  return router;
}

function leave(): void {
  listeners.forEach(([target, type, listener]) => target.removeEventListener(type, listener));
  listeners = [];
}

async function send(): Promise<void> {
  await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
}

async function search(term: string): Promise<void> {
  bus.analytics("search", term, [], 1);
  await send();
}

function sent(name?: string): SentEventType[] {
  return hoisted.pushMock.mock.calls
    .map(([command]) => command as InputPushCustomerActivityEventsType)
    .flatMap(({ events, sessionId, anonymousId }) =>
      events.map(({ context, ...event }) => ({
        ...event,
        sessionId,
        anonymousId: anonymousId ?? undefined,
        context: JSON.parse(context ?? "") as unknown,
      })),
    )
    .filter((event) => name === undefined || event.name === name) as SentEventType[];
}

function sentNames(): string[] {
  return sent().map(({ name }) => name);
}

/** The slug lookup of the next slug page, answered when the test calls what it returns. */
function deferSlugLookup(): () => Promise<void> {
  let answer: ((value: unknown) => void) | undefined;
  hoisted.queryMock.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );

  return async () => {
    answer?.({ data: { slugInfo: { entityInfo: { objectType: "CatalogProduct" } } } });
    await vi.advanceTimersByTimeAsync(0);
  };
}

const product = { code: "SKU-1", name: "Bolt", price: { actual: { amount: 10 }, list: { amount: 10 } } } as Product;

// The first import of what the module depends on is slow, and no single test's to wait for.
beforeAll(async () => {
  await import("./tracker");
}, 60_000);

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  hoisted.pushMock.mockReset().mockResolvedValue(undefined);
  hoisted.queryMock.mockReset().mockResolvedValue({ data: { slugInfo: null } });
  hoisted.settings.clear();
  hoisted.settings.set(ENABLED_KEY, true);
  hoisted.settings.set(COLLECT_ANONYMOUS_KEY, true);
  vi.stubGlobal("performance", { now: () => Date.now(), getEntriesByType: () => [{ type: "navigate" }] });

  for (const target of [window, document]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, "addEventListener").mockImplementation(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        listeners.push([target, type, listener]);
        add(type, listener, options);
      },
    );
  }
});

afterEach(() => {
  leave();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a page view that waits for its type", () => {
  it("is not recorded for the user who signed in meanwhile", async () => {
    const answerSlugLookup = deferSlugLookup();
    await load("/bolts/carriage-bolt", undefined);

    setVisitor(ALICE);
    await answerSlugLookup();
    await send();

    expect(sent("session_start").map(({ userId }) => userId)).toContain("alice");
    expect(sent("$pageview")).toEqual([]);
  });

  it("is not recorded once a visitor the store does not collect signs in", async () => {
    hoisted.settings.set(COLLECT_ANONYMOUS_KEY, false);
    const answerSlugLookup = deferSlugLookup();
    await load("/bolts/carriage-bolt", undefined);

    setVisitor(ALICE);
    await answerSlugLookup();
    await send();

    expect(sentNames()).toEqual(["session_start"]);
  });
});

describe("the anonymous id", () => {
  function storedId(): string | null {
    return localStorage.getItem(ANONYMOUS_ID_STORAGE_KEY);
  }

  it("is the tracker's own, never the guest id of the theme", async () => {
    await load("/cart", undefined);
    await search("bolt");

    expect(storedId()).toMatch(/^ca_[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/);
    expect(new Set(sent().map(({ anonymousId }) => anonymousId))).toEqual(new Set([storedId()]));
    expect(JSON.stringify(hoisted.pushMock.mock.calls)).not.toContain("guest-1");
  });

  it("stays with a guest through a reload and the next visit", async () => {
    await load("/cart", undefined);
    await search("bolt");
    await load("/cart", undefined);
    await search("nut");
    sessionStorage.clear();
    await load("/cart", undefined);
    await search("washer");

    const [first, reloaded, returned] = sent("search");
    expect(reloaded.anonymousId).toBe(first.anonymousId);
    expect(returned.anonymousId).toBe(first.anonymousId);
    expect(returned.sessionId).not.toBe(first.sessionId);
  });

  it("is not the same after someone was signed in, whether they sign out or their sign-in expires", async () => {
    await load("/cart", undefined);
    await search("bolt");
    await load("/cart", ALICE);
    await search("nut");
    expect(storedId()).toBeNull();
    setVisitor(undefined);
    await search("washer");
    setVisitor(ALICE);
    await search("screw");
    await load("/cart", undefined);
    await search("rivet");

    const [guest, signedIn, expired, signedInAgain, signedOut] = sent("search").map(({ anonymousId }) => anonymousId);
    expect([signedIn, signedInAgain]).toEqual([undefined, undefined]);
    expect(new Set([guest, expired, signedOut]).size).toBe(3);
  });

  it("is neither made nor kept in a store that collects nobody signed out", async () => {
    localStorage.setItem(ANONYMOUS_ID_STORAGE_KEY, "ca_from-before"); // nosemgrep: vc-token-in-web-storage -- an anonymous id fixture
    hoisted.settings.set(COLLECT_ANONYMOUS_KEY, false);

    await load("/cart", undefined);
    await search("bolt");

    expect(storedId()).toBeNull();
  });

  it("is not made while a gate is closed, and one made before stays for when it opens", async () => {
    let isOpen = false;
    await load("/cart", undefined, { gates: [() => isOpen] });
    await search("bolt");
    expect(storedId()).toBeNull();

    isOpen = true;
    await search("nut");
    const id = storedId();
    expect(id).not.toBeNull();

    isOpen = false;
    await load("/cart", undefined, { gates: [() => isOpen] });
    await search("washer");
    isOpen = true;
    await search("screw");

    expect(sent("search").map(({ anonymousId }) => anonymousId)).toEqual([id, id]);
  });

  it("lasts as long as the page when local storage is not available", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
      removeItem: () => {
        throw new DOMException("denied", "SecurityError");
      },
    });
    await load("/cart", undefined);
    await search("bolt");
    await search("nut");
    setVisitor(ALICE);
    await search("washer");
    setVisitor(undefined);
    await search("screw");

    const [first, second, , afterSignOut] = sent("search").map(({ anonymousId }) => anonymousId);
    expect(first).toMatch(/^ca_/);
    expect(second).toBe(first);
    expect(afterSignOut).toMatch(/^ca_/);
    expect(afterSignOut).not.toBe(first);
  });

  it("is on each event the one it was captured with, though it is reset before the event is sent", async () => {
    await load("/cart", undefined);
    await search("bolt");
    const id = storedId();

    bus.analytics("search", "nut", [], 1);
    setVisitor(ALICE);
    await vi.advanceTimersByTimeAsync(0);
    bus.analytics("search", "washer", [], 1);
    setVisitor(undefined);
    await vi.advanceTimersByTimeAsync(0);
    bus.analytics("search", "screw", [], 1);
    await send();

    expect(storedId()).not.toBe(id);
    expect(sent("search").map(({ userId, anonymousId }) => [userId, anonymousId])).toEqual([
      ["", id],
      ["", id],
      ["alice", undefined],
      ["", storedId()],
    ]);
  });
});

describe("a session", () => {
  it("goes on when a guest signs in, and through a reload", async () => {
    await load("/cart", undefined);
    await search("bolt");
    await load("/", ALICE);
    await search("nut");
    await load("/", ALICE);
    await search("washer");

    const [guest, signedIn, reloaded] = sent("search").map(({ sessionId }) => sessionId);
    expect(signedIn).toBe(guest);
    expect(reloaded).toBe(guest);
  });

  describe.each<[string, VisitorType, VisitorType]>([
    ["a user signs out or their sign-in expires", ALICE, undefined],
    ["another user takes over", ALICE, BOB],
    ["the user acts for another organization", ALICE, { userId: "alice", organizationId: "org-2" }],
  ])("when %s", (_case, before, after) => {
    it("ends on the open page, and the next one starts there", async () => {
      const router = await load("/cart?utm_source=newsletter", before);
      await search("bolt");
      await router.push("/sign-in");
      setVisitor(after);
      await search("nut");

      const [first, second] = sent("search");
      expect(second.sessionId).not.toBe(first.sessionId);
      expect(second.context.landing_path).toBe("/sign-in");
      expect(second.context).not.toHaveProperty("utm_source");
      expect(sent("session_start").map(({ sessionId }) => sessionId)).toEqual([first.sessionId, second.sessionId]);
    });

    it("ends on a page load, and the next one starts from it", async () => {
      await load("/cart?utm_source=newsletter", before);
      await search("bolt");
      await load("/?utm_source=spring", after);
      await search("nut");

      const [first, second] = sent("search");
      expect(second.sessionId).not.toBe(first.sessionId);
      expect(second.context).toMatchObject({ landing_path: "/", utm_source: "spring" });
    });
  });

  it("ends with a sign-out also in a store that collects nobody signed out", async () => {
    hoisted.settings.set(COLLECT_ANONYMOUS_KEY, false);
    await load("/cart", ALICE);
    await search("bolt");
    setVisitor(undefined);
    await search("not collected");
    setVisitor(ALICE);
    await search("nut");

    const [first, second] = sent("search");
    expect(second.sessionId).not.toBe(first.sessionId);
  });
});

describe("a session start", () => {
  it("is sent again under the same id by the next event once the request that carried it is lost", async () => {
    hoisted.pushMock.mockRejectedValue(new Error("offline"));
    await load("/cart", ALICE);
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS * 5);
    const [lost] = sent("session_start");
    hoisted.pushMock.mockReset().mockResolvedValue(undefined);

    await search("bolt");
    await search("nut");

    expect(sentNames()).toEqual(["session_start", "search", "search"]);
    expect(sent("session_start")[0].id).toBe(lost.id);
  });

  it("goes with every event of its session that is still offered, also once it was offered twice itself", async () => {
    hoisted.pushMock.mockRejectedValue(new Error("offline"));
    await load("/cart", ALICE);
    await send();
    bus.analytics("search", "bolt", [], 1);
    await send();
    hoisted.pushMock.mockReset().mockResolvedValue(undefined);
    await send();
    await send();

    expect(sentNames()).toEqual(["session_start", "search"]);
  });

  it("is sent again by the next page, under the same id, when the page was left without an answer", async () => {
    hoisted.pushMock.mockReturnValue(new Promise(() => undefined));
    await load("/cart", ALICE);
    window.dispatchEvent(new Event("pagehide"));
    const [unanswered] = sent("session_start");
    hoisted.pushMock.mockReset().mockResolvedValue(undefined);

    await load("/", ALICE);
    await send();
    await load("/", ALICE);
    await send();

    const starts = sent("session_start");
    expect(starts).toHaveLength(1);
    expect(starts[0]).toMatchObject({ id: unanswered.id, sessionId: unanswered.sessionId });
  });

  it("is sent again after a gate closed on the retry of its request", async () => {
    let isOpen = true;
    hoisted.pushMock.mockRejectedValueOnce(new Error("offline"));
    await load("/cart", ALICE, { gates: [() => isOpen] });
    await send();
    isOpen = false;
    await send();
    isOpen = true;
    hoisted.pushMock.mockClear();

    await search("bolt");

    expect(sentNames()).toEqual(["session_start", "search"]);
  });
});

describe("what happens before the tracker is there", () => {
  it("is recorded with its own time and page, every page viewed included", async () => {
    const router = await land("/bolts/carriage-bolt", undefined);
    const viewedAt = new Date().toISOString();
    bus.analytics("viewItem", product);
    vi.setSystemTime(Date.now() + 5000);
    await router.push("/cart");
    await startTracker();
    await send();

    const context = { path: "/bolts/carriage-bolt", landing_path: "/bolts/carriage-bolt" };
    expect(sent("session_start")).toMatchObject([{ occurredDate: viewedAt, context }]);
    expect(sent("view_item")).toMatchObject([{ occurredDate: viewedAt, context }]);
    expect(sent("$pageview")).toMatchObject([
      { occurredDate: viewedAt, context },
      { occurredDate: new Date(Date.parse(viewedAt) + 5000).toISOString(), context: { path: "/cart" } },
    ]);
  });

  it("is not recorded for a visitor who came after", async () => {
    await land("/cart", undefined);
    bus.analytics("search", "bolt", [], 1);
    setVisitor(ALICE);
    await startTracker();
    await search("nut");

    expect(sent("$pageview")).toEqual([]);
    expect(sent("search")).toHaveLength(1);
    expect(sent().every(({ userId }) => userId === "alice")).toBe(true);
  });

  it("is not recorded when a gate was closed then, though it opens before the tracker is there", async () => {
    let isOpen = false;
    await land("/cart", undefined, { gates: [() => isOpen] });
    bus.analytics("search", "bolt", [], 1);
    isOpen = true;
    bus.analytics("search", "nut", [], 1);
    await startTracker();
    await send();

    expect(sentNames()).toEqual(["session_start", "search"]);
  });
});

describe("an abandoned cart", () => {
  it("can be read from what is collected without any option", async () => {
    const cart = { currency: { code: "USD" }, total: { amount: 20 }, items: [] } as unknown as CartType;
    await load("/cart", ALICE);
    await send();
    hoisted.pushMock.mockClear();

    bus.analytics("beginCheckout", cart);
    bus.analytics("removeItemsFromCart", []);
    bus.analytics("clearCart", cart);
    await send();

    expect(sentNames()).toEqual(["begin_checkout", "remove_from_cart", "clear_cart"]);
  });
});
