import { flushPromises } from "@vue/test-utils";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { PAGE_VIEW_EVENT } from "./constants";
import type { MomentType, ReserveType } from "./types";
import type { LocationQuery, Router } from "vue-router";

const hoisted = vi.hoisted(() => ({
  captureMock: vi.fn(),
  queryMock: vi.fn(),
}));

vi.mock("@/core/api/graphql/client", () => ({
  apolloClient: { query: hoisted.queryMock },
}));

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({
    isAuthenticated: { value: true },
    user: { value: { id: "user-1" } },
    organization: { value: null },
    operator: { value: null },
  }),
}));

const { trackPageViews } = await import("./page-views");
const { readMoment } = await import("./moment");

const Page = { template: "<div />" };

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/catalog", name: "Catalog", component: Page },
      { path: "/sign-in", name: "SignIn", component: Page },
      { path: "/shared-list/:sharingKey", name: "SharedList", component: Page },
      { path: "/:pathMatch(.*)*", name: "Matcher", component: Page },
    ],
  });
}

type ViewType = {
  properties: Record<string, unknown>;
  path?: string;
  query?: LocationQuery;
  occurredDate?: Date;
};

function pageViews(): ViewType[] {
  return hoisted.captureMock.mock.calls
    .filter(([name]) => name === PAGE_VIEW_EVENT)
    .map(([, properties, { page, occurredDate }]) => ({ properties, ...page, occurredDate }) as ViewType);
}

/** A slug lookup the test answers when it wants to, with the given object type. */
function deferSlugLookup(): (objectType: string) => Promise<void> {
  let answer: ((value: unknown) => void) | undefined;
  hoisted.queryMock.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );
  return async (objectType) => {
    answer?.({ data: { slugInfo: { entityInfo: { objectType } } } });
    await flushPromises();
  };
}

/** Each event is captured with the moment it was reserved for. */
function reserveWhile(isCollecting: () => boolean): ReserveType {
  return (eventName: string, moment: MomentType) =>
    isCollecting() ? (properties) => void hoisted.captureMock(eventName, properties, moment) : undefined;
}

/** On the page the tracker starts on, as it starts after the first navigation. */
async function startOn(path: string, isCollecting = (): boolean => true): Promise<Router> {
  const router = buildRouter();
  await router.push(path);
  trackPageViews(router, reserveWhile(isCollecting)).sendPageView(
    router.currentRoute.value,
    readMoment(router.currentRoute.value),
  );
  return router;
}

describe("trackPageViews", () => {
  beforeEach(() => {
    hoisted.queryMock.mockReset();
  });

  it("sends a view of the page it starts on and one per navigation, with the route name, page type and path", async () => {
    const router = await startOn("/catalog");

    await router.push("/sign-in");

    expect(pageViews()).toMatchObject([
      { properties: { route_name: "Catalog", page_type: "catalog" }, path: "/catalog" },
      { properties: { route_name: "SignIn", page_type: "sign_in" }, path: "/sign-in" },
    ]);
  });

  it("sends a slug page's view once the slug tells what the page is", async () => {
    const answerSlugLookup = deferSlugLookup();
    const router = await startOn("/sign-in");

    await router.push("/bolts/carriage-bolt");

    expect(pageViews()).toHaveLength(1);

    await answerSlugLookup("CatalogProduct");

    expect(pageViews().slice(1)).toMatchObject([
      { properties: { route_name: "Matcher", page_type: "product" }, path: "/bolts/carriage-bolt" },
    ]);
  });

  it("sends the view of a slug page it starts on once the slug tells what the page is", async () => {
    const answerSlugLookup = deferSlugLookup();

    await startOn("/bolts/carriage-bolt");

    expect(pageViews()).toEqual([]);

    await answerSlugLookup("CatalogProduct");

    expect(pageViews()).toMatchObject([{ properties: { page_type: "product" }, path: "/bolts/carriage-bolt" }]);
  });

  it("sends a slug page left before its type came back untyped, as the page and the moment it was viewed", async () => {
    deferSlugLookup();
    const router = await startOn("/bolts/carriage-bolt");

    const leftAt = new Date();
    await router.push("/sign-in");

    const [slugView, signInView] = pageViews();
    expect(slugView).toMatchObject({ properties: { route_name: "Matcher" }, path: "/bolts/carriage-bolt" });
    expect(slugView.properties.page_type).toBeUndefined();
    expect(slugView.occurredDate?.getTime()).toBeLessThanOrEqual(leftAt.getTime());
    expect(signInView).toMatchObject({ properties: { page_type: "sign_in" }, path: "/sign-in" });
    expect(pageViews()).toHaveLength(2);
  });

  it("sends a slug page's view untyped when asked before its type came back, and not again once it comes", async () => {
    const answerSlugLookup = deferSlugLookup();
    const router = buildRouter();
    await router.push("/bolts/carriage-bolt");
    const { sendPageView, sendPendingPageView } = trackPageViews(
      router,
      reserveWhile(() => true),
    );
    sendPageView(router.currentRoute.value, readMoment(router.currentRoute.value));

    sendPendingPageView();

    expect(pageViews()).toMatchObject([{ properties: { route_name: "Matcher" }, path: "/bolts/carriage-bolt" }]);
    expect(pageViews()[0].properties.page_type).toBeUndefined();

    await answerSlugLookup("CatalogProduct");
    sendPendingPageView();

    expect(pageViews()).toHaveLength(1);
  });

  it("sends a slug page untyped when the lookup fails", async () => {
    hoisted.queryMock.mockRejectedValueOnce(new Error("network"));

    await startOn("/bolts/carriage-bolt");
    await flushPromises();

    expect(pageViews()).toHaveLength(1);
    expect(pageViews()[0].properties.page_type).toBeUndefined();
  });

  it("stores a route with a secret in its URL as its pattern, and no query or hash of any page", async () => {
    const router = await startOn("/shared-list/3f9c-secret-key?token=1#key");

    await router.push("/bolts/carriage-bolt?token=2#key");
    await flushPromises();

    expect(pageViews().map(({ path }) => path)).toEqual(["/shared-list/:sharingKey", "/bolts/carriage-bolt"]);
  });

  it("gives the query of the page viewed, which a visit starting there reads its campaign from", async () => {
    deferSlugLookup();
    const router = await startOn("/bolts/carriage-bolt?utm_source=newsletter");

    await router.push("/sign-in");

    expect(pageViews().map(({ query }) => query)).toEqual([{ utm_source: "newsletter" }, {}]);
  });

  it("sends no view of a page shown while a gate is closed, even once it opens before the page's type is known", async () => {
    let isOpen = false;
    const answerSlugLookup = deferSlugLookup();
    const router = await startOn("/catalog", () => isOpen);

    await router.push("/bolts/carriage-bolt");
    isOpen = true;
    await answerSlugLookup("CatalogProduct");

    expect(pageViews()).toEqual([]);

    await router.push("/sign-in");

    expect(pageViews()).toMatchObject([{ properties: { page_type: "sign_in" }, path: "/sign-in" }]);
  });

  it("sends nothing for a jump to an anchor of the page, and a view for a change of its query", async () => {
    const router = await startOn("/catalog?view=grid");

    await router.push("/catalog?view=grid#reviews");
    await router.push("/catalog?view=grid");

    expect(pageViews()).toHaveLength(1);

    await router.push("/catalog?view=list#reviews");
    await router.push("/catalog#reviews");
    await router.push("/sign-in#top");

    expect(pageViews().map(({ path }) => path)).toEqual(["/catalog", "/catalog", "/catalog", "/sign-in"]);
  });

  it("sends nothing for a navigation that did not happen", async () => {
    const router = buildRouter();
    router.beforeEach((to) => to.path !== "/sign-in");
    await router.push("/catalog");
    trackPageViews(
      router,
      reserveWhile(() => true),
    );

    await router.push("/sign-in");

    expect(pageViews()).toHaveLength(0);

    await router.push("/bolts");
    await flushPromises();

    expect(pageViews()).toHaveLength(1);
  });
});
