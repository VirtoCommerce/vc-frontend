import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import { createMemoryHistory, createRouter, createWebHistory } from "vue-router";
import { DEBUG_PREFIX, ENABLED_KEY, SESSION_STORAGE_KEY } from "./constants";
import { readStored } from "./storage";
import type { InitOptionsType } from "./types";
import type { TrackerType } from "@/core/types/analytics";
import type { Router } from "vue-router";

const hoisted = vi.hoisted(() => ({
  startTrackerMock: vi.fn(),
  addTrackerMock: vi.fn(),
  pushMock: vi.fn(),
  warnMock: vi.fn(),
  errorMock: vi.fn(),
  checkedOptions: [] as unknown[],
  ignoreChunkLoadFailureMock: vi.fn(),
  enabledKeys: new Set<string>(),
  isDevelopment: false,
  isChunkBroken: false,
}));

vi.mock("./tracker", () => ({
  get startTracker() {
    if (hoisted.isChunkBroken) {
      throw new Error("chunk not loaded");
    }
    return hoisted.startTrackerMock;
  },
}));

vi.mock("./collection", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./collection")>();
  return {
    ...actual,
    acceptExtraEvents: (extraEvents?: InitOptionsType["extraEvents"]) => {
      hoisted.checkedOptions.push(extraEvents);
      return actual.acceptExtraEvents(extraEvents);
    },
  };
});

vi.mock("./api/graphql/mutations/pushCustomerActivityEvents", () => ({
  pushCustomerActivityEvents: hoisted.pushMock,
}));

vi.mock("./page-views", () => ({
  trackPageViews: () => ({ sendPageView: vi.fn(), sendPendingPageView: vi.fn() }),
}));

vi.mock("@/core/composables/useAnalytics", () => ({
  useAnalytics: () => ({ addTracker: hoisted.addTrackerMock }),
}));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({
    isEnabled: (key: string) => hoisted.enabledKeys.has(key),
    getSettingValue: () => undefined,
  }),
}));

vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({ currentCurrency: { value: { code: "USD" } } }),
}));

vi.mock("@/core/constants", () => ({
  get IS_DEVELOPMENT() {
    return hoisted.isDevelopment;
  },
}));

vi.mock("@/core/globals", () => ({
  globals: { currencyCode: "USD", storeId: "store-1", userId: "anonymous-1" },
}));

vi.mock("@/core/utilities/logger", () => ({
  Logger: { debug: vi.fn(), warn: hoisted.warnMock, error: hoisted.errorMock },
}));

vi.mock("@/core/utilities/optional-chunk", () => ({
  ignoreChunkLoadFailure: hoisted.ignoreChunkLoadFailureMock,
}));

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({
    isAuthenticated: ref(true),
    user: ref({ id: "user-1" }),
    organization: ref({ id: "org-1" }),
    operator: ref(null),
  }),
}));

const { init } = await import("./index");
const actualTracker = await vi.importActual<typeof import("./tracker")>("./tracker");

const Page = { template: "<div />" };

let scope = effectScope();

function buildRouter() {
  return createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: Page }] });
}

/** A catch-all from the start, and the punchout sign-in added later, as a module or a plugin adds its routes. */
function buildAppRouter(): { router: Router; addLaterRoutes: () => void } {
  const router = createRouter({
    history: createWebHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: Page }],
  });
  return {
    router,
    addLaterRoutes: () =>
      router.addRoute({ path: "/punchout/:sessionToken", name: "PunchoutSession", component: Page }),
  };
}

async function settle(): Promise<void> {
  await vi.dynamicImportSettled();
  await flushPromises();
}

describe("init", () => {
  beforeEach(() => {
    scope = effectScope();
    localStorage.clear();
    hoisted.pushMock.mockResolvedValue(undefined);
    hoisted.enabledKeys.clear();
    hoisted.enabledKeys.add(ENABLED_KEY);
    hoisted.isDevelopment = false;
    hoisted.isChunkBroken = false;
    hoisted.checkedOptions.length = 0;
    hoisted.warnMock.mockReset();
    history.replaceState(null, "", "/");
  });

  afterEach(() => {
    scope.stop();
  });

  it("starts nothing while the store has the module off", async () => {
    hoisted.enabledKeys.clear();
    const router = buildRouter();

    init(router);
    await router.push("/");
    await settle();

    expect(hoisted.startTrackerMock).not.toHaveBeenCalled();
    expect(hoisted.addTrackerMock).not.toHaveBeenCalled();
  });

  it("checks the options in development mode, warning of a refused name, and starts nothing", async () => {
    hoisted.isDevelopment = true;
    const router = buildRouter();

    init(router, { extraEvents: () => ({ "Not-A-Name": {}, quote_requested: {} }) });
    await router.push("/");
    await settle();
    window.dispatchEvent(new Event("pagehide"));

    expect(hoisted.warnMock).toHaveBeenCalledExactlyOnceWith(
      DEBUG_PREFIX,
      expect.stringContaining('"Not-A-Name" is not collected'),
    );
    expect(hoisted.startTrackerMock).not.toHaveBeenCalled();
    expect(hoisted.pushMock).not.toHaveBeenCalled();
    expect(hoisted.addTrackerMock).not.toHaveBeenCalled();
  });

  it("checks nothing in development mode while the store has the module off", async () => {
    hoisted.isDevelopment = true;
    hoisted.enabledKeys.clear();
    const router = buildRouter();

    init(router, { extraEvents: () => ({ "Not-A-Name": {} }) });
    await router.push("/");
    await settle();

    expect(hoisted.checkedOptions).toEqual([]);
    expect(hoisted.warnMock).not.toHaveBeenCalled();
  });

  it("starts the tracker after the first navigation, with the location the visit landed on and its options", async () => {
    history.replaceState(null, "", "/punchout/3f9c-token?utm_source=newsletter#top");
    const { router, addLaterRoutes } = buildAppRouter();
    router.beforeEach((to) => (to.path === "/" ? true : "/"));
    const options: InitOptionsType = { extraEvents: () => ({ view_cart: {} }), gates: [() => true] };

    init(router, options);
    addLaterRoutes();
    await settle();

    expect(hoisted.startTrackerMock).not.toHaveBeenCalled();

    await router.push(router.options.history.location);
    await settle();

    expect(hoisted.startTrackerMock).toHaveBeenCalledExactlyOnceWith(
      router,
      "/punchout/3f9c-token?utm_source=newsletter#top",
      expect.any(Function),
      options,
    );
  });

  it("stores no punchout token of a landing on a route a later module adds", async () => {
    hoisted.startTrackerMock.mockImplementationOnce((...args: Parameters<typeof actualTracker.startTracker>) =>
      scope.run(() => actualTracker.startTracker(...args)),
    );
    history.replaceState(null, "", "/punchout/3f9c-token");
    const { router, addLaterRoutes } = buildAppRouter();

    init(router);
    await settle();
    addLaterRoutes();
    await router.push(router.options.history.location);
    await settle();
    window.dispatchEvent(new Event("pagehide"));

    const sent = JSON.stringify(hoisted.pushMock.mock.calls);
    expect(sent).toContain("session_start");
    expect(sent).not.toContain("3f9c-token");
    expect(JSON.parse(readStored(SESSION_STORAGE_KEY) ?? "null")).toMatchObject({
      start: { path: "/punchout/:sessionToken" },
    });
  });

  it("logs a tracker that cannot load and leaves the failure to nobody else", async () => {
    hoisted.isChunkBroken = true;
    const router = buildRouter();

    init(router);
    await router.push("/");
    await settle();

    expect(hoisted.ignoreChunkLoadFailureMock).toHaveBeenCalledWith(
      expect.objectContaining({ message: "chunk not loaded" }),
    );
    expect(hoisted.errorMock).toHaveBeenCalledTimes(1);
    expect((hoisted.addTrackerMock.mock.calls[0][0] as TrackerType).events.search).toBeUndefined();
  });
});
