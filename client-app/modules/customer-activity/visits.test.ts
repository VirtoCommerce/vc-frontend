import { ApolloLink, Observable, execute } from "@apollo/client/core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, shallowRef } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import {
  AddItemDocument,
  AuthorizePaymentDocument,
  CreateOrderFromCartDocument,
  GetFullCartDocument,
  InitializePaymentDocument,
} from "@/core/api/graphql/types";
import { ApproveQuoteRequestDocument } from "@/modules/quotes/api/graphql/types";
import { PushCustomerActivityEventsDocument } from "./api/graphql/types";
import { ANONYMOUS_ID_STORAGE_KEY, COLLECT_ANONYMOUS_KEY, ENABLED_KEY, FLUSH_DELAY_MS } from "./constants";
import { SESSION_HEADER } from "./order-session";
import { readStored, writeStored } from "./storage";
import type { InputPushCustomerActivityEventsType } from "./api/graphql/types";
import type { InitOptionsType } from "./types";
import type { CartType, Product } from "@/core/api/graphql/types";
import type { useAnalytics } from "@/core/composables/useAnalytics";
import type { DocumentNode } from "graphql";
import type { Router } from "vue-router";

/** The module as a page runs it: `init`, the bus, the router, the queue and the session. Only the network is not real. */

type VisitorType = { userId: string; organizationId: string; operatorId?: string } | undefined;

type TabType = {
  bus: ReturnType<typeof useAnalytics>;
  router: Router;
  visitor: ReturnType<typeof createVisitor>;
  headersLink: ApolloLink;
};

type SentEventType = {
  id: string;
  name: string;
  sessionId: string;
  anonymousId?: string;
  userId: string;
  organizationId: string;
  occurredDate: string;
  properties: Record<string, unknown>;
  context: Record<string, string>;
};

const ALICE: VisitorType = { userId: "alice", organizationId: "org-1" };
const BOB: VisitorType = { userId: "bob", organizationId: "org-1" };
const BOB_BY_OPERATOR: VisitorType = { userId: "bob", organizationId: "org-1", operatorId: "rep" };

const MINUTE_MS = 60_000;
/** The setting's default, as no test sets it. */
const TIMEOUT_MS = 30 * MINUTE_MS;

const hoisted = vi.hoisted(() => ({
  pushMock: vi.fn(),
  queryMock: vi.fn(),
  settings: new Map<string, unknown>(),
  endpoint: "",
  globals: { storeId: "store-1", userId: "", currencyCode: "USD" },
  visitor: {},
}));

vi.mock("./api/graphql/mutations/pushCustomerActivityEvents", () => ({
  pushCustomerActivityEvents: hoisted.pushMock,
}));

vi.mock("@/core/api/graphql/client", () => ({
  apolloClient: { query: hoisted.queryMock },
}));

vi.mock("@/core/api/graphql/consts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/api/graphql/consts")>()),
  get HTTP_ENDPOINT_URL() {
    return hoisted.endpoint;
  },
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

/** The tab in front: the one whose visitor acts. */
let tab: TabType;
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

/** What `useUser` gives of the user, who is replaced as a whole. */
function createVisitor(initial: VisitorType) {
  const current = shallowRef(initial);

  return {
    current,
    isAuthenticated: computed(() => !!current.value),
    user: computed(() => ({ id: current.value?.userId ?? "guest-1" })),
    organization: computed(() => (current.value ? { id: current.value.organizationId } : null)),
    operator: computed(() => (current.value?.operatorId ? { userName: current.value.operatorId } : null)),
  };
}

function setVisitor(visitor: VisitorType): void {
  tab.visitor.current.value = visitor;
}

function switchTo(next: TabType): void {
  tab = next;
  hoisted.visitor = next.visitor;
}

/** A page load up to the end of the first navigation: every module anew, the browser's storage as it was. */
async function land(path: string, visitor: VisitorType, options?: InitOptionsType): Promise<Router> {
  leave();
  vi.resetModules();
  hoisted.globals.userId = visitor?.userId ?? "guest-1";
  const router = buildRouter(path);
  const { useAnalytics } = await import("@/core/composables/useAnalytics");
  const { operationHeadersLink } = await import("@/core/api/graphql/config/links/operation-headers");
  switchTo({ bus: useAnalytics(), router, visitor: createVisitor(visitor), headersLink: operationHeadersLink });
  const { init } = await import("./index");
  init(router, options);
  await router.push(path);

  return router;
}

/** Another tab, opened with `noopener` as the theme does: it shares the local storage, not the session storage. */
async function openTab(path: string, visitor: VisitorType, options?: InitOptionsType): Promise<TabType> {
  sessionStorage.clear();
  await load(path, visitor, options);

  return tab;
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

function pass(ms: number): void {
  vi.setSystemTime(Date.now() + ms);
}

async function search(term: string): Promise<void> {
  tab.bus.analytics("search", term, [], 1);
  await send();
}

function sent(name?: string): SentEventType[] {
  return hoisted.pushMock.mock.calls
    .map(([command]) => command as InputPushCustomerActivityEventsType)
    .flatMap(({ events, sessionId, anonymousId }) =>
      events.map(({ context, properties, ...event }) => ({
        ...event,
        sessionId,
        anonymousId: anonymousId ?? undefined,
        properties: JSON.parse(properties ?? "") as unknown,
        context: JSON.parse(context ?? "") as unknown,
      })),
    )
    .filter((event) => name === undefined || event.name === name) as SentEventType[];
}

function sentNames(): string[] {
  return sent().map(({ name }) => name);
}

function sentSearches(): Record<string, SentEventType> {
  return Object.fromEntries(sent("search").map((event) => [event.properties.search_term, event]));
}

/** The headers a GraphQL request of the tab in front leaves with, but for those every request has. */
function request(query: DocumentNode): Record<string, string> {
  let headers: Record<string, string> | undefined;
  const network = new ApolloLink((operation) => {
    headers = operation.getContext().headers as typeof headers;
    return Observable.of({ data: {} });
  });
  execute(ApolloLink.from([tab.headersLink, network]), { query }).subscribe({});

  return headers ?? {};
}

/** The session the platform puts the new order in. */
function placeOrder(): string | undefined {
  return new Headers(request(CreateOrderFromCartDocument)).get(SESSION_HEADER) ?? undefined;
}

function setNavigationType(type: NavigationTimingType): void {
  vi.stubGlobal("performance", { now: () => Date.now(), getEntriesByType: () => [{ type }] });
}

/** Of the modules of the page loaded last. */
async function resetTracking(): Promise<void> {
  const module = await import("./index");
  module.resetTracking();
}

/** What the module keeps in the browser. */
function storedKeys(): string[] {
  return [localStorage, sessionStorage]
    .flatMap((storage) => Object.keys(storage))
    .filter((key) => key.startsWith("vc-customer-activity"));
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
  hoisted.endpoint = "/graphql";
  setNavigationType("navigate");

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

  it("is recorded for the guest who saw it, though a user came and went before its type did", async () => {
    await load("/cart", undefined);
    await search("first guest");
    const answerSlugLookup = deferSlugLookup();
    await tab.router.push("/bolts/carriage-bolt");
    setVisitor(ALICE);
    setVisitor(undefined);
    await answerSlugLookup();
    await search("second guest");

    const searches = sentSearches();
    const [view] = sent("$pageview").filter(({ context }) => context.path === "/bolts/carriage-bolt");
    expect(searches["second guest"].sessionId).not.toBe(searches["first guest"].sessionId);
    expect(searches["second guest"].anonymousId).not.toBe(searches["first guest"].anonymousId);
    expect(view).toMatchObject({
      sessionId: searches["first guest"].sessionId,
      anonymousId: searches["first guest"].anonymousId,
    });
  });

  it("stays in the session it happened in, though the next one began before its type came", async () => {
    const answerSlugLookup = deferSlugLookup();
    await load("/bolts/carriage-bolt", ALICE);
    const viewedAt = new Date().toISOString();
    pass(TIMEOUT_MS + MINUTE_MS);
    await search("back");
    await answerSlugLookup();
    await send();

    const [start, nextStart] = sent("session_start");
    expect(sent("$pageview")).toMatchObject([{ sessionId: start.sessionId, occurredDate: viewedAt }]);
    expect(sent("search")).toMatchObject([{ sessionId: nextStart.sessionId }]);
    expect(nextStart.sessionId).not.toBe(start.sessionId);
  });
});

describe("the anonymous id", () => {
  function storedId(): string | null {
    return readStored(ANONYMOUS_ID_STORAGE_KEY);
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
    pass(TIMEOUT_MS + MINUTE_MS);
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

  it.each<[string, () => Promise<unknown>]>([
    ["on a page load", () => load("/cart", undefined)],
    ["on the open page", async () => setVisitor(undefined)],
  ])("is not one that was there while a user was signed in, once they leave %s", async (_case, signOut) => {
    await load("/cart", ALICE);
    await search("bolt");
    writeStored(ANONYMOUS_ID_STORAGE_KEY, "ca_from-before");

    await signOut();
    await search("nut");

    expect(sentSearches().nut.anonymousId).toMatch(/^ca_/);
    expect(sentSearches().nut.anonymousId).not.toBe("ca_from-before");
  });

  it("is neither made nor kept in a store that collects nobody signed out", async () => {
    writeStored(ANONYMOUS_ID_STORAGE_KEY, "ca_from-before");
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

    tab.bus.analytics("search", "nut", [], 1);
    setVisitor(ALICE);
    await vi.advanceTimersByTimeAsync(0);
    tab.bus.analytics("search", "washer", [], 1);
    setVisitor(undefined);
    await vi.advanceTimersByTimeAsync(0);
    tab.bus.analytics("search", "screw", [], 1);
    await send();

    expect(storedId()).not.toBe(id);
    expect(sent("search").map(({ userId, anonymousId }) => [userId, anonymousId])).toEqual([
      ["", id],
      ["", id],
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

  it("goes on when a guest signs in on the open page", async () => {
    await load("/cart", undefined);
    await search("bolt");
    setVisitor(ALICE);
    await search("nut");

    const [guest, signedIn] = sent("search");
    expect(signedIn).toMatchObject({ userId: "alice", sessionId: guest.sessionId });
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

  it("does not give the guest after a sign-out the referrer of the user before them", async () => {
    vi.spyOn(document, "referrer", "get").mockReturnValue("https://partner.example/deals");
    await load("/cart", ALICE);
    await search("bolt");
    setNavigationType("reload");
    await load("/cart", undefined);
    await search("nut");

    expect(sentSearches().bolt.context).toMatchObject({ referrer: "https://partner.example/deals" });
    expect(sentSearches().nut.context).not.toHaveProperty("referrer");
  });

  it("ends after a pause also when the clock was set back in between", async () => {
    await load("/cart", ALICE);
    pass(24 * 60 * MINUTE_MS);
    await search("a day ahead");
    pass(-24 * 60 * MINUTE_MS);
    await search("set right");
    pass(MINUTE_MS);
    await search("a minute later");

    const searches = sentSearches();
    expect(searches["set right"].sessionId).not.toBe(searches["a day ahead"].sessionId);
    expect(searches["a minute later"].sessionId).toBe(searches["set right"].sessionId);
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
    tab.bus.analytics("search", "bolt", [], 1);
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
    tab.bus.analytics("viewItem", product);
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
    tab.bus.analytics("search", "bolt", [], 1);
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
    tab.bus.analytics("search", "bolt", [], 1);
    isOpen = true;
    tab.bus.analytics("search", "nut", [], 1);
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

    tab.bus.analytics("beginCheckout", cart);
    tab.bus.analytics("removeItemsFromCart", []);
    tab.bus.analytics("clearCart", cart);
    await send();

    expect(sentNames()).toEqual(["begin_checkout", "remove_from_cart", "clear_cart"]);
  });
});

describe("tabs of one browser", () => {
  it("share one session, with how the visit started on the events of each", async () => {
    await openTab("/bolts?utm_source=google", undefined);
    await search("first tab");
    await openTab("/bolts/carriage-bolt", undefined);
    await search("second tab");
    await openTab("/cart", undefined);
    await search("third tab");

    expect(new Set(sent().map(({ sessionId }) => sessionId)).size).toBe(1);
    expect(sent("session_start")).toHaveLength(1);
    for (const { context } of sent()) {
      expect(context).toMatchObject({ landing_path: "/bolts", utm_source: "google" });
    }
  });

  it("keep it alive for each other, and follow the one that starts the next", async () => {
    const first = await openTab("/bolts", ALICE);
    await search("first tab");
    const second = await openTab("/cart", ALICE);
    pass(TIMEOUT_MS - MINUTE_MS);
    await search("second tab");
    pass(TIMEOUT_MS - MINUTE_MS);
    switchTo(first);
    await search("first tab, kept alive");
    pass(TIMEOUT_MS + MINUTE_MS);
    switchTo(second);
    await search("second tab, next visit");
    switchTo(first);
    await search("first tab, next visit");

    const searches = sentSearches();
    expect(searches["second tab"].sessionId).toBe(searches["first tab"].sessionId);
    expect(searches["first tab, kept alive"].sessionId).toBe(searches["first tab"].sessionId);
    expect(searches["second tab, next visit"].sessionId).not.toBe(searches["first tab"].sessionId);
    expect(searches["first tab, next visit"].sessionId).toBe(searches["second tab, next visit"].sessionId);
  });

  it.each<[string, VisitorType]>([
    ["another user", BOB],
    ["the guest left by an expired sign-in", undefined],
    ["the same user's operator", { userId: "alice", organizationId: "org-1", operatorId: "rep" }],
  ])(
    "record nothing from one that still shows a user after another tab met %s, whose session goes on",
    async (_case, next) => {
      const stale = await openTab("/cart", ALICE);
      await search("alice");
      const current = await openTab("/", next);
      await search("next");

      switchTo(stale);
      await search("stale");
      await stale.router.push("/sign-in");
      switchTo(current);
      await search("next again");

      const searches = sentSearches();
      expect(searches).not.toHaveProperty("stale");
      expect(sent("$pageview").map(({ context }) => context.path)).not.toContain("/sign-in");
      expect(searches.next.sessionId).not.toBe(searches.alice.sessionId);
      expect(searches["next again"].sessionId).toBe(searches.next.sessionId);
      expect(searches["next again"].anonymousId).toBe(searches.next.anonymousId);
    },
  );

  it("record nothing from one that still shows a guest after another tab signed them in, and no guest id either", async () => {
    const stale = await openTab("/cart", undefined);
    await search("guest");
    const current = await openTab("/", ALICE);
    await search("alice");

    switchTo(stale);
    await search("stale");
    expect(readStored(ANONYMOUS_ID_STORAGE_KEY)).toBeNull();
    setVisitor(ALICE);
    await search("caught up");
    switchTo(current);
    await search("alice again");

    const searches = sentSearches();
    expect(searches).not.toHaveProperty("stale");
    expect(searches["caught up"].sessionId).toBe(searches.guest.sessionId);
    expect(searches["alice again"].sessionId).toBe(searches.guest.sessionId);
  });

  it("record nothing from one that shows a user who left, though the session of the one after them has timed out", async () => {
    const stale = await openTab("/cart", ALICE);
    await search("alice");
    await openTab("/", BOB);
    await search("bob");
    pass(TIMEOUT_MS + MINUTE_MS);

    switchTo(stale);
    await search("stale");

    expect(sentSearches()).not.toHaveProperty("stale");
  });

  it("send what was captured under its own session, though another tab ended it before the request left", async () => {
    const first = await openTab("/cart", ALICE);
    await search("sent");
    tab.bus.analytics("search", "queued", [], 1);
    await openTab("/", BOB);
    switchTo(first);
    await send();

    const searches = sentSearches();
    expect(searches.queued).toMatchObject({ userId: "alice", sessionId: searches.sent.sessionId });
  });

  it("have a session each when local storage is not available", async () => {
    const denied = (): never => {
      throw new DOMException("denied", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: denied, setItem: denied, removeItem: denied });
    const first = await openTab("/bolts?utm_source=google", ALICE);
    await search("first tab");
    await openTab("/cart", ALICE);
    await search("second tab");
    switchTo(first);
    await search("first tab again");

    const searches = sentSearches();
    expect(searches["second tab"].sessionId).not.toBe(searches["first tab"].sessionId);
    expect(searches["first tab again"].sessionId).toBe(searches["first tab"].sessionId);
  });
});

describe("a sign-in on someone's behalf", () => {
  it("does not go on with the session of the guest whose tab it was started from", async () => {
    await load("/cart?utm_source=google", undefined);
    await search("operator, signed out");
    await load("/", BOB_BY_OPERATOR);
    await search("operator as bob");
    await load("/", BOB_BY_OPERATOR);
    await search("operator as bob, reloaded");

    const searches = sentSearches();
    expect(searches["operator as bob"].sessionId).not.toBe(searches["operator, signed out"].sessionId);
    expect(searches["operator as bob"].anonymousId).toBeUndefined();
    expect(searches["operator as bob"].context).toMatchObject({ landing_path: "/" });
    expect(searches["operator as bob"].context).not.toHaveProperty("utm_source");
    expect(searches["operator as bob, reloaded"].sessionId).toBe(searches["operator as bob"].sessionId);
  });

  it("has a session apart from the customer's own", async () => {
    await load("/cart", BOB);
    await search("bob");
    await load("/", BOB_BY_OPERATOR);
    await search("operator as bob");
    await load("/", BOB);
    await search("bob again");

    const searches = Object.values(sentSearches());
    expect(new Set(searches.map(({ sessionId }) => sessionId)).size).toBe(3);
    expect(searches.every(({ userId }) => userId === "bob")).toBe(true);
    expect(JSON.stringify(hoisted.pushMock.mock.calls)).not.toContain("rep");
  });

  it("takes nothing over that the customer did before it on the open page", async () => {
    await load("/", BOB);
    await search("bob");
    tab.bus.analytics("search", "bob, not sent yet", [], 1);
    setVisitor(BOB_BY_OPERATOR);
    await search("operator as bob");

    expect(Object.keys(sentSearches())).toEqual(["bob", "operator as bob"]);
  });

  it("has a session for each operator", async () => {
    await load("/", BOB_BY_OPERATOR);
    await search("operator");
    await load("/", { userId: "bob", organizationId: "org-1", operatorId: "another rep" });
    await search("another operator");

    const searches = sentSearches();
    expect(searches["another operator"].sessionId).not.toBe(searches.operator.sessionId);
  });
});

describe("two stores on one origin", () => {
  afterEach(() => {
    hoisted.globals.storeId = "store-1";
  });

  it("have a visit and a guest each", async () => {
    await load("/bolts?utm_source=google", undefined);
    await search("first store");
    hoisted.globals.storeId = "store-2";
    await load("/cart", undefined);
    await search("second store");
    hoisted.globals.storeId = "store-1";
    await load("/", undefined);
    await search("first store again");

    const searches = sentSearches();
    expect(searches["second store"].sessionId).not.toBe(searches["first store"].sessionId);
    expect(searches["second store"].anonymousId).not.toBe(searches["first store"].anonymousId);
    expect(searches["second store"].context).toMatchObject({ landing_path: "/cart" });
    expect(searches["second store"].context).not.toHaveProperty("utm_source");
    expect(searches["first store again"]).toMatchObject({
      sessionId: searches["first store"].sessionId,
      anonymousId: searches["first store"].anonymousId,
    });
  });
});

describe("a reset", () => {
  let isAllowed: boolean;
  const options: InitOptionsType = { gates: [() => isAllowed] };

  beforeEach(() => {
    isAllowed = true;
  });

  /** A consent taken back and given again at once, before anything on its way comes to an end. */
  async function withdrawAndAgree(): Promise<void> {
    isAllowed = false;
    await resetTracking();
    isAllowed = true;
  }

  it("leaves nothing in the browser, and the next event has a session and a guest id of its own", async () => {
    await load("/bolts?utm_source=google", undefined, options);
    await search("before");
    await tab.router.push("/cart");
    await send();
    isAllowed = false;
    await resetTracking();
    expect(storedKeys()).toEqual([]);

    isAllowed = true;
    await search("after");

    const searches = sentSearches();
    expect(searches.after.sessionId).not.toBe(searches.before.sessionId);
    expect(searches.after.anonymousId).not.toBe(searches.before.anonymousId);
    expect(searches.after.context).toMatchObject({ landing_path: "/cart" });
    expect(searches.after.context).not.toHaveProperty("utm_source");
  });

  it("also ends a session and a guest id that the page keeps itself, with storage full", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    await load("/cart", undefined, options);
    await search("before");
    await withdrawAndAgree();
    await search("after");

    const searches = sentSearches();
    expect(searches.after.sessionId).not.toBe(searches.before.sessionId);
    expect(searches.after.anonymousId).not.toBe(searches.before.anonymousId);
  });

  it("drops what has not been sent yet", async () => {
    await load("/cart", undefined, options);
    await send();
    tab.bus.analytics("search", "before", [], 1);
    await withdrawAndAgree();
    await search("after");

    expect(Object.keys(sentSearches())).toEqual(["after"]);
  });

  it("drops a page view that waits for its type", async () => {
    await load("/cart", undefined, options);
    await send();
    const answerSlugLookup = deferSlugLookup();
    await tab.router.push("/bolts/carriage-bolt");
    await withdrawAndAgree();
    await answerSlugLookup();
    await search("after");

    expect(sent("$pageview").map(({ context }) => context.path)).toEqual(["/cart"]);
  });

  it("drops the retry of a request that was on its way", async () => {
    await load("/cart", undefined, options);
    await send();
    let fail = (): void => undefined;
    hoisted.pushMock.mockReturnValueOnce(
      new Promise((_resolve, reject) => (fail = () => reject(new Error("offline")))),
    );
    await search("before");
    await withdrawAndAgree();
    fail();
    await search("after");

    expect(sent("search").map(({ properties }) => properties.search_term)).toEqual(["before", "after"]);
  });

  it("keeps the answer to a request that was on its way off the browser's storage", async () => {
    let answer = (): void => undefined;
    hoisted.pushMock.mockReturnValueOnce(new Promise<void>((resolve) => (answer = resolve)));
    await load("/cart", undefined, options);
    await send();
    await withdrawAndAgree();
    answer();
    await vi.advanceTimersByTimeAsync(0);

    expect(storedKeys()).toEqual([]);
  });

  it("drops what happened before the tracker is there", async () => {
    await land("/cart", undefined, options);
    tab.bus.analytics("search", "before", [], 1);
    await withdrawAndAgree();
    await startTracker();
    await search("after");

    expect(Object.keys(sentSearches())).toEqual(["after"]);
    expect(sent("$pageview")).toEqual([]);
  });

  it("keeps how the visit started for a visitor who refused at first and agrees on the same page load", async () => {
    isAllowed = false;
    await load("/bolts?utm_source=google", undefined, options);
    await withdrawAndAgree();
    await search("after");

    expect(sentSearches().after.context).toMatchObject({ landing_path: "/bolts", utm_source: "google" });
  });

  it("removes what a visit before left in a store that has the module off", async () => {
    await load("/cart", undefined);
    await search("bolt");
    hoisted.settings.set(ENABLED_KEY, false);
    await load("/cart", undefined);
    expect(storedKeys()).not.toEqual([]);
    await resetTracking();

    expect(storedKeys()).toEqual([]);
  });
});

describe("a closed gate", () => {
  it("keeps how the visit started off the browser's storage, and on the page for when the gate opens", async () => {
    let isOpen = false;
    const router = await load("/bolts?utm_source=google", ALICE, { gates: [() => isOpen] });
    await search("not recorded");
    await router.push("/cart");
    pass(TIMEOUT_MS + MINUTE_MS);
    expect(storedKeys()).toEqual([]);

    isOpen = true;
    await search("recorded");

    expect(sentNames()).toEqual(["session_start", "search"]);
    expect(sent("search")[0].context).toMatchObject({ landing_path: "/bolts", utm_source: "google", path: "/cart" });
  });

  it("does not end the session stored before, which goes on once the gate opens", async () => {
    await load("/cart", undefined);
    await search("bolt");
    let isOpen = false;
    await load("/", ALICE, { gates: [() => isOpen] });
    await search("not recorded");
    isOpen = true;
    await search("nut");

    const [guest, signedIn] = sent("search");
    expect(signedIn.sessionId).toBe(guest.sessionId);
  });

  it("does not keep the session of someone who left while it was closed", async () => {
    await load("/cart", ALICE);
    await search("bolt");
    await load("/", undefined, { gates: [() => false] });
    expect(storedKeys()).toEqual([]);
    await load("/", ALICE);
    await search("nut");

    const [first, second] = sent("search");
    expect(second.sessionId).not.toBe(first.sessionId);
  });

  it("does not let how a signed-in user arrived pass to the guest after them", async () => {
    let isOpen = false;
    const router = await load("/bolts?utm_source=google", ALICE, { gates: [() => isOpen] });
    await router.push("/sign-in");
    setVisitor(undefined);
    isOpen = true;
    await search("nut");

    expect(sent("search")[0].context).toMatchObject({ landing_path: "/sign-in" });
    expect(sent("search")[0].context).not.toHaveProperty("utm_source");
  });

  it("keeps the answer to a request that was on its way off the browser's storage", async () => {
    let isOpen = true;
    let answer = (): void => undefined;
    hoisted.pushMock.mockReturnValue(new Promise<void>((resolve) => (answer = resolve)));
    await load("/cart", ALICE, { gates: [() => isOpen] });
    await send();
    const keys = storedKeys();

    isOpen = false;
    answer();
    await vi.advanceTimersByTimeAsync(0);

    expect(storedKeys()).toEqual(keys);
  });
});

describe("a signed-out visitor in a store that does not collect them", () => {
  beforeEach(() => {
    hoisted.settings.set(COLLECT_ANONYMOUS_KEY, false);
  });

  it("brings how the visit started to the session they sign in to", async () => {
    const router = await load("/bolts?utm_source=google", undefined);
    pass(TIMEOUT_MS - MINUTE_MS);
    await router.push("/cart");
    pass(TIMEOUT_MS - MINUTE_MS);
    await load("/", ALICE);
    await search("bolt");

    expect(sent().every(({ userId }) => userId === "alice")).toBe(true);
    expect(sent("search")[0].context).toMatchObject({ landing_path: "/bolts", utm_source: "google" });
  });

  it("tells no later campaign when a guard's sign-in leads back to the landing page", async () => {
    await land("/bolts?utm_source=google", undefined);
    await tab.router.push("/sign-in");
    await startTracker();
    await load("/bolts?utm_source=google", ALICE);
    await search("bolt");

    expect(sentNames()).not.toContain("campaign_details");
    expect(sent("search")[0].context).toMatchObject({ landing_path: "/bolts", utm_source: "google" });
  });

  it("tells the later campaign they came with only when the sign-in leads back to its page", async () => {
    await load("/bolts?utm_source=google", undefined);
    await load("/nuts?utm_source=newsletter", undefined);
    await load("/cart", ALICE);
    await search("bolt");
    expect(sentNames()).not.toContain("campaign_details");

    await load("/nuts?utm_source=newsletter", ALICE);
    await search("nut");
    expect(sent("campaign_details")).toMatchObject([{ properties: { source: "newsletter" } }]);
  });

  it("does not bring it to a later visit", async () => {
    await load("/bolts?utm_source=google", undefined);
    pass(TIMEOUT_MS + MINUTE_MS);
    await load("/cart", ALICE);
    await search("bolt");

    expect(sent("search")[0].context).toMatchObject({ landing_path: "/cart" });
    expect(sent("search")[0].context).not.toHaveProperty("utm_source");
  });
});

describe("a later campaign", () => {
  it("is an event of the session it arrives in, for each page load that brings one", async () => {
    await load("/bolts?utm_source=google&utm_campaign=spring", ALICE);
    await search("bolt");
    await openTab(
      "/nuts?utm_source=news%E2%80%8Bletter&utm_medium=email&utm_campaign=june&utm_term=nut&utm_content=top",
      ALICE,
    );
    await search("nut");

    const [first, second] = sent("search");
    expect(second.sessionId).toBe(first.sessionId);
    expect(second.context).toMatchObject({ landing_path: "/bolts", utm_source: "google" });
    expect(sent("campaign_details")).toMatchObject([
      {
        sessionId: first.sessionId,
        userId: "alice",
        properties: { source: "newsletter", medium: "email", campaign: "june", term: "nut", content: "top" },
        context: { path: "/nuts", landing_path: "/bolts" },
      },
    ]);
  });

  it("names the page it was on, though a guard led the visitor elsewhere", async () => {
    await load("/cart", ALICE);
    await search("bolt");
    await land("/nuts?utm_source=newsletter", ALICE);
    await tab.router.push("/sign-in");
    await startTracker();
    await search("nut");

    expect(sent("campaign_details")).toMatchObject([{ context: { path: "/nuts" } }]);
  });

  it("is not told by a reload, nor by a page opened inside the storefront", async () => {
    await load("/bolts?utm_source=google", ALICE);
    await search("bolt");
    await tab.router.push("/nuts?utm_source=newsletter");
    await search("nut");
    setNavigationType("reload");
    await load("/bolts?utm_source=google", ALICE);
    await search("washer");

    expect(sent("campaign_details")).toEqual([]);
  });

  it("is not told by a page load without one, nor by one with the campaign the session began with", async () => {
    await load("/bolts?utm_source=google&utm_medium=cpc", undefined);
    await search("bolt");
    await load("/cart", undefined);
    await search("nut");
    await load("/bolts?utm_source=google&utm_medium=cpc", ALICE);
    await search("washer");
    expect(sent("campaign_details")).toEqual([]);

    await load("/bolts?utm_source=google&utm_medium=email", ALICE);
    await search("screw");
    expect(sent("campaign_details")).toMatchObject([{ properties: { source: "google", medium: "email" } }]);
  });

  it("is told once in a row, and again after another one", async () => {
    await load("/bolts?utm_source=google", undefined);
    await search("bolt");
    await load("/nuts?utm_source=newsletter", undefined);
    await search("nut");
    await openTab("/nuts?utm_source=newsletter", ALICE);
    await search("washer");
    await load("/bolts?utm_source=google", ALICE);
    await search("screw");

    expect(sent("campaign_details").map(({ properties }) => properties.source)).toEqual(["newsletter", "google"]);
    expect(sent("search").at(-1)?.context).toMatchObject({ utm_source: "google", landing_path: "/bolts" });
    expect(JSON.stringify(hoisted.pushMock.mock.calls)).not.toContain("lastCampaign");
  });

  it("is not told by the reload of a tab opened before another one came", async () => {
    await openTab("/bolts?utm_source=google", ALICE);
    await search("bolt");
    await openTab("/nuts?utm_source=newsletter", ALICE);
    await search("nut");
    setNavigationType("reload");
    await openTab("/bolts?utm_source=google", ALICE);
    await search("washer");

    expect(sent("campaign_details").map(({ properties }) => properties.source)).toEqual(["newsletter"]);
  });

  it("waits for a gate that is closed as the page loads", async () => {
    await load("/cart", ALICE);
    await search("bolt");
    let isOpen = false;
    await load("/nuts?utm_source=newsletter", ALICE, { gates: [() => isOpen] });
    await tab.router.push("/cart");
    isOpen = true;
    await search("nut");
    await search("washer");

    expect(sent("campaign_details")).toMatchObject([
      { properties: { source: "newsletter" }, context: { path: "/nuts" }, sessionId: sent("search")[0].sessionId },
    ]);
  });

  it("can be a click on a Google ad, whose id is not kept", async () => {
    await load("/bolts?gclid=click-1", ALICE);
    await search("bolt");
    await load("/nuts?gclid=click-2&utm_campaign=june", ALICE);
    await search("nut");

    expect(sent("search")[0].context).toMatchObject({ utm_source: "google", utm_medium: "cpc" });
    expect(sent("campaign_details").map(({ properties }) => properties)).toEqual([
      { source: "google", medium: "cpc", campaign: "june" },
    ]);
    expect(JSON.stringify([hoisted.pushMock.mock.calls, { ...localStorage }])).not.toContain("click-");
  });

  it("is the one an address names itself, though it has the id of a Google ad too", async () => {
    await load("/bolts?gclid=click-1&utm_source=partner&utm_medium=banner", ALICE);
    await search("bolt");

    expect(sent("search")[0].context).toMatchObject({ utm_source: "partner", utm_medium: "banner" });
  });
});

describe("an order", () => {
  it("names the session of the visit, and nothing else of it", async () => {
    await load("/cart", undefined);
    await search("bolt");

    const headers = request(CreateOrderFromCartDocument);

    expect(headers).toEqual({ [SESSION_HEADER.toLowerCase()]: sent("search")[0].sessionId });
  });

  it.each([
    ["a query", GetFullCartDocument],
    ["a change of the cart", AddItemDocument],
    ["the preparation of a payment", InitializePaymentDocument],
    ["the authorization of a payment", AuthorizePaymentDocument],
    ["the approval of a quote", ApproveQuoteRequestDocument],
    ["the tracker's own request", PushCustomerActivityEventsDocument],
  ])("is alone in naming it: not %s", async (_case, operation) => {
    await load("/cart", ALICE);

    expect(request(operation)).toEqual({});
  });

  it("keeps the visit alive, as an event does", async () => {
    await load("/cart", ALICE);
    await search("bolt");
    pass(TIMEOUT_MS - MINUTE_MS);
    const session = placeOrder();
    pass(TIMEOUT_MS - MINUTE_MS);
    await search("nut");

    expect(sent("search").map(({ sessionId }) => sessionId)).toEqual([session, session]);
  });

  it("starts the next visit after a pause", async () => {
    await load("/cart", ALICE);
    await search("bolt");
    pass(TIMEOUT_MS + MINUTE_MS);
    const session = placeOrder();
    await search("nut");

    const searches = sentSearches();
    expect(session).not.toBe(searches.bolt.sessionId);
    expect(session).toBe(searches.nut.sessionId);
    expect(sent("session_start").map(({ sessionId }) => sessionId)).toEqual([searches.bolt.sessionId, session]);
  });

  it("names the session of who is there now", async () => {
    await load("/cart", ALICE);
    const first = placeOrder();
    setVisitor(BOB);
    const second = placeOrder();
    await search("nut");

    expect(second).not.toBe(first);
    expect(second).toBe(sent("search")[0].sessionId);
  });

  it("names it to another origin only when the options allow that origin", async () => {
    hoisted.endpoint = "https://api.example.com/graphql";
    await load("/cart", ALICE);

    expect(placeOrder()).toBeUndefined();

    await load("/cart", ALICE, { sessionHeaderOrigins: ["https://api.example.com"] });

    expect(placeOrder()).toBeDefined();
  });

  it("goes out in a browser that keeps nothing, with the session of the page", async () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException("blocked", "SecurityError");
      });
    }
    await load("/cart", ALICE);
    await search("bolt");

    expect(placeOrder()).toBe(sent("search")[0].sessionId);
  });

  it("goes out without a session when a gate fails", async () => {
    await load("/cart", ALICE, {
      gates: [
        () => {
          throw new Error("broken");
        },
      ],
    });

    expect(request(CreateOrderFromCartDocument)).toEqual({});
  });

  it("names none in a store with the module off", async () => {
    hoisted.settings.set(ENABLED_KEY, false);
    await load("/cart", ALICE);

    expect(request(CreateOrderFromCartDocument)).toEqual({});
  });

  it("names none before the tracker is there", async () => {
    await land("/cart", ALICE);

    expect(placeOrder()).toBeUndefined();

    await startTracker();

    expect(placeOrder()).toBeDefined();
  });

  it("names none while a gate is closed, and stores nothing", async () => {
    let isOpen = false;
    await load("/cart", ALICE, { gates: [() => isOpen] });

    expect(placeOrder()).toBeUndefined();
    expect(storedKeys()).toEqual([]);

    isOpen = true;

    expect(placeOrder()).toBeDefined();
  });

  it("names none for a signed-out visitor in a store that does not collect them", async () => {
    hoisted.settings.set(COLLECT_ANONYMOUS_KEY, false);
    await load("/cart", undefined);

    expect(placeOrder()).toBeUndefined();

    setVisitor(ALICE);

    expect(placeOrder()).toBeDefined();
  });

  it("names none in a tab that still shows a visitor who left", async () => {
    const stale = await openTab("/cart", ALICE);
    await openTab("/cart", BOB);
    switchTo(stale);

    expect(placeOrder()).toBeUndefined();
  });
});
