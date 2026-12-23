import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { COLLECTED_EVENTS, SESSION_START_EVENT, SESSION_STORAGE_KEY } from "./constants";
import type { TakeOverType } from "./early-actions";
import type { InitOptionsType } from "./types";
import type { CartType, CustomerOrderType, Product } from "@/core/api/graphql/types";
import type { TrackerEventsType } from "@/core/types/analytics";
import type { RouteLocationNormalizedGeneric, Router } from "vue-router";

const hoisted = vi.hoisted(() => {
  const sendPendingPageViewMock = vi.fn();
  const sendPageViewMock = vi.fn();

  return {
    captureMock: vi.fn(),
    flushMock: vi.fn(),
    queueOptionsMock: vi.fn(),
    takeOverMock: vi.fn<TakeOverType>(),
    sendPendingPageViewMock,
    sendPageViewMock,
    trackPageViewsMock: vi.fn(() => ({
      sendPageView: sendPageViewMock,
      sendPendingPageView: sendPendingPageViewMock,
    })),
    timeoutMinutes: 30,
  };
});

const isAuthenticated = ref(false);
const organization = ref<{ id: string } | null>(null);

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ isAuthenticated, user: ref({ id: "user-1" }), organization }),
}));

vi.mock("./composables/useActivityQueue", () => ({
  useActivityQueue: (options: unknown) => {
    hoisted.queueOptionsMock(options);
    return { capture: hoisted.captureMock, flush: hoisted.flushMock };
  },
}));

vi.mock("./page-views", () => ({
  trackPageViews: hoisted.trackPageViewsMock,
}));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ isEnabled: () => true, getSettingValue: () => hoisted.timeoutMinutes }),
}));

vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({ currentCurrency: { value: { code: "USD" } } }),
}));

vi.mock("@/core/globals", () => ({
  globals: { currencyCode: "USD" },
}));

const { startTracker: startTrackerOutsideScope } = await import("./tracker");

let scope = effectScope();

/** In a scope, so the watchers and page listeners of one case are gone before the next one counts its own. */
function startTracker(router: Router, options?: InitOptionsType, landingLocation = "/"): void {
  scope.run(() => startTrackerOutsideScope(router, landingLocation, hoisted.takeOverMock, options));
}

function buildRouter() {
  return createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { template: "<div />" } }] });
}

/** Name and properties: none of these events names a moment, as each happens now. */
function capturedNow(): unknown[] {
  return hoisted.captureMock.mock.calls.map(([name, properties, moment]) =>
    moment === undefined ? [name, properties] : moment,
  );
}

function busEvents(): TrackerEventsType {
  return hoisted.takeOverMock.mock.calls[0][0];
}

type QueueOptionsType = Parameters<typeof import("./composables/useActivityQueue").useActivityQueue>[0];

function queueOptions(): QueueOptionsType {
  return hoisted.queueOptionsMock.mock.calls[0][0] as QueueOptionsType;
}

function sessionStarts(): number {
  return hoisted.captureMock.mock.calls.filter(([name]) => name === SESSION_START_EVENT).length;
}

describe("startTracker", () => {
  beforeEach(() => {
    scope = effectScope();
    sessionStorage.clear();
    isAuthenticated.value = false;
    organization.value = null;
    hoisted.timeoutMinutes = 30;
    hoisted.takeOverMock.mockReset().mockReturnValue([]);
  });

  afterEach(() => {
    scope.stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("joins the bus and follows the router", () => {
    const router = buildRouter();

    startTracker(router);

    expect(hoisted.takeOverMock).toHaveBeenCalledTimes(1);
    expect(hoisted.trackPageViewsMock).toHaveBeenCalledWith(router, hoisted.captureMock, expect.any(Function));
  });

  it("reads how the visit started from where it landed, even for a visitor whose events are not collected", () => {
    startTracker(
      createRouter({
        history: createMemoryHistory(),
        routes: [{ path: "/shared-list/:sharingKey", component: { template: "<div />" } }],
      }),
      {},
      "/shared-list/3f9c-secret?utm_source=newsletter#top",
    );

    expect(JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY) ?? "null")).toMatchObject({
      landing_path: "/shared-list/:sharingKey",
      utm_source: "newsletter",
    });
  });

  it("gives the queue the current route's path, as its pattern when it has parameters of its own", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/", component: { template: "<div />" } },
        { path: "/shared-list/:sharingKey", component: { template: "<div />" } },
      ],
    });
    startTracker(router);
    const { readMoment } = queueOptions();

    await router.push("/shared-list/3f9c-secret?utm_source=newsletter#top");

    expect(readMoment().page).toEqual({ path: "/shared-list/:sharingKey", query: { utm_source: "newsletter" } });
  });

  it("ends a visit after the pause the store sets, as it is set when the next event comes", () => {
    vi.useFakeTimers();
    startTracker(buildRouter());
    const { getSession } = queueOptions();
    const act = (): string =>
      getSession({ identity: undefined, occurredDate: new Date(), page: { path: "/cart", query: {} } }).id;

    const first = act();
    vi.setSystemTime(Date.now() + 29 * 60_000);
    expect(act()).toBe(first);

    hoisted.timeoutMinutes = 1;
    vi.setSystemTime(Date.now() + 2 * 60_000);
    const second = act();
    expect(second).not.toBe(first);

    hoisted.timeoutMinutes = 0;
    vi.setSystemTime(Date.now() + 24 * 60 * 60_000);
    expect(act()).toBe(second);
  });

  it("starts a new visit on a page load after that pause, for a visitor not collected too", () => {
    vi.useFakeTimers();
    sessionStorage.setItem(
      SESSION_STORAGE_KEY, // nosemgrep: vc-token-in-web-storage -- a visit session fixture
      JSON.stringify({ id: "session-1", landing_path: "/catalog", last_active_at: Date.now() - 31 * 60_000 }),
    );
    vi.stubGlobal("performance", { getEntriesByType: () => [{ type: "navigate" }] });

    startTracker(buildRouter(), {}, "/?utm_source=spring");

    const stored = JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY) ?? "null") as { id: string };
    expect(stored).toMatchObject({ landing_path: "/", utm_source: "spring" });
    expect(stored.id).not.toBe("session-1");
  });

  it("asks for a session start at once and whenever the visitor signs in or acts for another organization", async () => {
    startTracker(buildRouter());

    expect(sessionStarts()).toBe(1);

    isAuthenticated.value = true;
    organization.value = { id: "org-1" };
    await nextTick();

    expect(sessionStarts()).toBe(2);

    organization.value = { id: "org-2" };
    await nextTick();

    expect(sessionStarts()).toBe(3);

    organization.value = { id: "org-2" };
    await nextTick();

    expect(sessionStarts()).toBe(3);
  });

  it("collects the module's events and the accepted extra ones, and asks the gates of its options", () => {
    const isOpen = ref(true);

    startTracker(buildRouter(), {
      extraEvents: { begin_checkout: {}, "Not-A-Name": {} },
      gates: [() => isOpen.value],
    });

    const [{ collectedEvents, isCollecting }] = hoisted.queueOptionsMock.mock.calls[0] as [
      { collectedEvents: ReadonlySet<string>; isCollecting: () => boolean },
    ];
    expect(collectedEvents).toEqual(new Set([...COLLECTED_EVENTS, "begin_checkout"]));
    expect(isCollecting()).toBe(true);

    isOpen.value = false;

    expect(isCollecting()).toBe(false);
  });

  it("hands the tracker the extra events of its options next to the module's own", async () => {
    startTracker(buildRouter(), {
      extraEvents: { wishlist_added: { addItemToWishList: (item) => ({ item_id: item.code }) } },
    });
    hoisted.captureMock.mockReset();

    await busEvents().addItemToWishList?.({ code: "SKU-1" } as Product);

    expect(capturedNow()).toEqual([
      ["add_to_wishlist", expect.objectContaining({ items: [expect.objectContaining({ item_id: "SKU-1" })] })],
      ["wishlist_added", { item_id: "SKU-1" }],
    ]);
  });

  it("sends an event the mapping sends on a bus event once, and on another bus event its extra handler sends it too", async () => {
    startTracker(buildRouter(), {
      extraEvents: {
        begin_checkout: {
          beginCheckout: (cart) => ({ cart_id: cart.id }),
          placeOrder: (order) => ({ order_id: order.id }),
        },
      },
    });
    hoisted.captureMock.mockReset();

    await busEvents().beginCheckout?.({
      id: "cart-1",
      currency: { code: "USD" },
      total: { amount: 1 },
      items: [],
    } as unknown as CartType);

    expect(capturedNow()).toEqual([["begin_checkout", expect.objectContaining({ value: 1 })]]);

    hoisted.captureMock.mockReset();
    await busEvents().placeOrder?.({ id: "order-1", items: [] } as unknown as CustomerOrderType);

    expect(capturedNow()).toEqual([
      ["place_order", expect.objectContaining({ transaction_id: "order-1" })],
      ["begin_checkout", { order_id: "order-1" }],
    ]);
  });

  it("passes bus events on under their GA4 names", async () => {
    startTracker(buildRouter());
    hoisted.captureMock.mockReset();

    await busEvents().search?.("bolt", [{ code: "A" }], 3);

    expect(hoisted.captureMock).toHaveBeenCalledWith(
      "search",
      { search_term: "bolt", items_count: 3, visible_items: "A" },
      undefined,
    );
  });

  it("records what happened before it as of then, whatever the bus event's own handlers do", () => {
    const [first, second] = [new Date("2026-12-01T10:00:00Z"), new Date("2026-12-01T10:00:01Z")].map(
      (occurredDate) => ({
        identity: undefined,
        occurredDate,
        page: { path: "/bolts", query: {} },
      }),
    );
    const viewed = buildRouter().resolve("/") as RouteLocationNormalizedGeneric;
    hoisted.takeOverMock.mockReturnValue([
      { viewed, moment: first },
      { busEvent: "clearCart", args: [], moment: second },
      { busEvent: "customEvent", args: [], moment: second },
      { busEvent: "search", args: ["bolt", [], 3], moment: second },
    ]);

    startTracker(buildRouter());

    expect(hoisted.sendPageViewMock).toHaveBeenCalledExactlyOnceWith(viewed, first);
    expect(hoisted.captureMock.mock.calls).toEqual([
      [SESSION_START_EVENT, undefined, first],
      ["search", expect.objectContaining({ search_term: "bolt" }), second],
    ]);
  });

  it("sends what is queued with keepalive when the page is hidden or left, a view waiting for its type first", () => {
    startTracker(buildRouter());

    window.dispatchEvent(new Event("pagehide"));

    expect(hoisted.flushMock).toHaveBeenCalledExactlyOnceWith({ keepalive: true });
    expect(hoisted.sendPendingPageViewMock).toHaveBeenCalledOnce();
    expect(hoisted.sendPendingPageViewMock).toHaveBeenCalledBefore(hoisted.flushMock);

    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));

    expect(hoisted.flushMock).toHaveBeenCalledTimes(2);
    expect(hoisted.flushMock).toHaveBeenLastCalledWith({ keepalive: true });
    expect(hoisted.sendPendingPageViewMock).toHaveBeenCalledTimes(2);

    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));

    expect(hoisted.flushMock).toHaveBeenCalledTimes(2);
  });
});
