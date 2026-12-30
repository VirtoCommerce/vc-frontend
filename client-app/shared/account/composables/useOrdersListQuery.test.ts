import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { useOrdersListQuery } from "./useOrdersListQuery";

enableAutoUnmount(afterEach);

// The real router: a mocked replace lands at once and hides what happens before the route catches up.
async function openList(url: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/orders", name: "Orders", component: {} },
      { path: "/custom", name: "Custom", component: {} },
    ],
  });
  await router.push(url);

  let list!: ReturnType<typeof useOrdersListQuery>;
  const TestList = defineComponent({
    setup() {
      list = useOrdersListQuery(["total"]);
      return () => null;
    },
  });
  mount(TestList, { global: { plugins: [router] } });

  return { router, list };
}

describe("useOrdersListQuery", () => {
  it("keeps the first of two writes made before the route catches up", async () => {
    const { router, list } = await openList("/orders?utm_source=mail");

    list.write({ filter: { statuses: ["New"], customerNames: [] } });
    const state = list.write({ sort: "total:asc" });
    await flushPromises();

    expect(state).toMatchObject({ filter: { statuses: ["New"] }, sort: "total:asc" });
    expect(router.currentRoute.value.query).toEqual({ utm_source: "mail", status: ["New"], sort: "total:asc" });
  });

  it("keeps the buyers in the link and reads them back", async () => {
    const { router, list } = await openList("/orders");

    list.write({ filter: { statuses: [], customerNames: ["Ann", "Bob"] } });
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ customerName: ["Ann", "Bob"] });
    expect(list.state.value.filter.customerNames).toEqual(["Ann", "Bob"]);
  });

  it("reads a value repeated in the link once", async () => {
    const { list } = await openList("/orders?status=New&status=New&status=Pending");

    expect(list.state.value.filter.statuses).toEqual(["New", "Pending"]);
  });

  it("builds on the route again once a write has landed", async () => {
    const { router, list } = await openList("/orders");

    list.write({ keyword: "SKU1" });
    await flushPromises();
    await router.push("/orders?status=New");
    list.write({ page: 2 });
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ status: ["New"], page: "2" });
  });

  it("forgets a write whose navigation was never finished once the link changes", async () => {
    const { router, list } = await openList("/orders");
    const removeGuard = router.beforeEach(() => new Promise<void>(() => {}));

    list.write({ keyword: "SKU1" });
    await flushPromises();
    removeGuard();
    await router.push("/orders?status=New");
    list.write({ page: 2 });
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ status: ["New"], page: "2" });
  });

  it("keeps earlier writes on a page of another route, whose link stays untouched", async () => {
    const { router, list } = await openList("/custom");

    list.write({ filter: { statuses: ["New"], customerNames: [] } });
    await flushPromises();
    const state = list.write({ page: 2 });
    await flushPromises();

    expect(state).toMatchObject({ filter: { statuses: ["New"] }, page: 2 });
    expect(router.currentRoute.value.fullPath).toBe("/custom");
  });

  it("clears the list params, an unfinished write included, and keeps the others", async () => {
    const { router, list } = await openList(
      "/orders?utm_source=mail&status=New&customerName=Ann&startDate=2026-01-01&endDate=2026-01-31&sort=total:asc&page=2",
    );

    list.write({ keyword: "SKU1" });
    list.clear();
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ utm_source: "mail" });
  });

  it("leaves the link of another route alone when cleared", async () => {
    const { router, list } = await openList("/custom?page=2");

    list.clear();
    await flushPromises();

    expect(router.currentRoute.value.fullPath).toBe("/custom?page=2");
  });
});
