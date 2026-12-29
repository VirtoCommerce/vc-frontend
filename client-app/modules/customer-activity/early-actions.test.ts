import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { MAX_EARLY_ACTIONS, TRACKER_NAME } from "./constants";
import { recordEarlyActions } from "./early-actions";
import type { TrackerType } from "@/core/types/analytics";
import type { Router } from "vue-router";

const hoisted = vi.hoisted(() => ({ addTrackerMock: vi.fn() }));

vi.mock("@/core/composables/useAnalytics", () => ({
  useAnalytics: () => ({ addTracker: hoisted.addTrackerMock }),
}));

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({
    isAuthenticated: { value: true },
    user: { value: { id: "user-1" } },
    organization: { value: null },
    operator: { value: null },
  }),
}));

const Page = { template: "<div />" };

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: Page },
      { path: "/shared-list/:sharingKey", component: Page },
    ],
  });
}

function tracker(): TrackerType {
  return hoisted.addTrackerMock.mock.calls[0][0] as TrackerType;
}

describe("recordEarlyActions", () => {
  beforeEach(() => {
    hoisted.addTrackerMock.mockReset();
  });

  it("keeps bus calls and page views in order, each with who acted and where", async () => {
    const router = buildRouter();
    const takeOver = recordEarlyActions(router, []);

    await router.push("/shared-list/3f9c-secret");
    void tracker().events.search?.("bolt", [], 1);

    expect(tracker().meta?.name).toBe(TRACKER_NAME);
    const moment = { identity: { userId: "user-1" }, page: { path: "/shared-list/:sharingKey" } };
    expect(takeOver({})).toMatchObject([
      { viewed: { path: "/shared-list/3f9c-secret" }, moment },
      { busEvent: "search", args: ["bolt", [], 1], moment },
    ]);
  });

  it("gives the bus the tracker's handlers and records nothing more", async () => {
    const router = buildRouter();
    const takeOver = recordEarlyActions(router, []);
    const search = vi.fn();
    void tracker().events.search?.("nut");

    expect(takeOver({ search })).toHaveLength(1);
    void tracker().events.search?.("bolt");
    await router.push("/");

    expect(search).toHaveBeenCalledExactlyOnceWith("bolt");
    expect(takeOver({})).toEqual([]);
  });

  it("keeps the view of the page landed on with an anchor, and none for a jump to another anchor of it", async () => {
    const router = buildRouter();
    const takeOver = recordEarlyActions(router, []);

    await router.push("/#offers");
    await router.push("/#news");

    expect(takeOver({})).toMatchObject([{ viewed: { fullPath: "/#offers" } }]);
  });

  it("keeps no view of a page a navigation did not reach", async () => {
    const router = buildRouter();
    router.beforeEach((to) => to.path === "/");
    const takeOver = recordEarlyActions(router, []);

    await router.push("/shared-list/3f9c-secret");

    expect(takeOver({})).toEqual([]);
  });

  it("keeps the first actions, up to its limit", () => {
    const takeOver = recordEarlyActions(buildRouter(), []);

    for (let i = 0; i <= MAX_EARLY_ACTIONS; i++) {
      void tracker().events.search?.(`term ${i}`);
    }

    const actions = takeOver({});
    expect(actions).toHaveLength(MAX_EARLY_ACTIONS);
    expect(actions[0]).toMatchObject({ args: ["term 0"] });
  });
});
