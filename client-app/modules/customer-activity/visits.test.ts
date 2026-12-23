import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { COLLECT_ANONYMOUS_KEY, ENABLED_KEY, FLUSH_DELAY_MS } from "./constants";
import type { InputPushCustomerActivityEventsType } from "./api/graphql/types";
import type { InitOptionsType } from "./types";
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

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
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
  const router = buildRouter();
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

describe("the anonymous id of an event", () => {
  it("is the one of the moment it happened, whoever is there when it is sent", async () => {
    await load("/cart", undefined);
    await send();

    bus.analytics("search", "bolt", [], 1);
    hoisted.globals.userId = "guest-2";
    bus.analytics("search", "nut", [], 1);
    setVisitor(ALICE);
    bus.analytics("search", "washer", [], 1);
    await send();

    expect(sent("search")).toMatchObject([
      { userId: "", anonymousId: "guest-1" },
      { userId: "", anonymousId: "guest-2" },
      { userId: "alice", anonymousId: undefined },
    ]);
  });
});
