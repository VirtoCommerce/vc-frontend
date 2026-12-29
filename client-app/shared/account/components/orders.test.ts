import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reactive, ref } from "vue";
import { DEFAULT_SORT } from "@/core/constants";
import { Sort } from "@/core/types";
import { toEndDateFilterValue, toStartDateFilterValue } from "@/core/utilities";
import { useUserOrdersFilter } from "../composables/useUserOrdersFilter";
import Orders from "./orders.vue";
import type { LocationQueryRaw } from "vue-router";

const route = reactive<{ name: string; query: LocationQueryRaw }>({ name: "Orders", query: {} });
// Writes the query back at once (the real router is asynchronous), so the page sees its own writes.
const replace = vi.fn(({ query }: { query: LocationQueryRaw }) => {
  route.query = query;
  return Promise.resolve();
});

const fetchOrders = vi.fn();
const page = ref(1);
const pages = ref(0);
const sort = ref(new Sort());
const orderScope = ref<"private" | "organization">("private");
const requestedPages: number[] = [];

vi.mock("vue-router", () => ({
  useRoute: () => route,
  useRouter: () => ({ replace }),
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    d: (value: unknown) => String(value),
    n: (value: unknown) => String(value),
  }),
}));

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: () => ref(false) }),
  useMediaQuery: () => ref(false),
}));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getModuleSettings: () => ({ continue_shopping_link: undefined }) }),
}));

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ checkPermissions: () => false }),
}));

vi.mock("../composables", () => ({
  useOrderScope: () => ({ orderScope }),
}));

vi.mock("@/shared/account/composables/useUserOrders", async () => {
  const { ref: vueRef, shallowRef } = await import("vue");
  return {
    facets: shallowRef([]),
    useUserOrders: () => ({
      loading: vueRef(false),
      orders: vueRef([]),
      fetchOrders,
      sort,
      pages,
      page,
      keyword: vueRef(""),
      totalCount: vueRef(0),
    }),
  };
});

enableAutoUnmount(afterEach);

function mountOrders(props: { initialKeyword?: string } = {}, errorHandler?: () => void) {
  return mount(Orders, {
    props,
    global: {
      config: errorHandler ? { errorHandler } : {},
      mocks: { $t: (key: string) => key },
      stubs: {
        OrdersDesktopFilters: true,
        OrdersMobileFilters: true,
        OrdersFilterChips: true,
        OrdersList: true,
        OrdersSort: true,
        VcInput: true,
        VcButton: true,
        VcChip: true,
        VcIcon: true,
        VcEmptyView: true,
        VcWidget: true,
      },
    },
  });
}

function lastFilterExpression(): string {
  return fetchOrders.mock.lastCall?.[1] as string;
}

const CREATED_IN_NOVEMBER = `createddate:["${toStartDateFilterValue("2026-11-01")}" TO "${toEndDateFilterValue("2026-11-30")}"]`;

describe("orders list state in the link", () => {
  beforeEach(() => {
    route.query = {};
    replace.mockClear();
    fetchOrders.mockReset();
    fetchOrders.mockImplementation(() => {
      requestedPages.push(page.value);
      return Promise.resolve();
    });
    requestedPages.length = 0;
    page.value = 1;
    pages.value = 0;
    sort.value = new Sort();
    orderScope.value = "private";
    useUserOrdersFilter().resetFilterData();
  });

  it("applies the filters the link holds when the page opens, as after Back or a reload", async () => {
    route.query = {
      startDate: "2026-11-01",
      endDate: "2026-11-30",
      status: "Completed",
      sort: "total:asc",
      page: "2",
    };

    mountOrders();
    await flushPromises();

    expect(lastFilterExpression()).toContain('status:"Completed"');
    expect(lastFilterExpression()).toContain(CREATED_IN_NOVEMBER);
    expect(requestedPages.at(-1)).toBe(2);
    expect(sort.value.toString()).toBe("total:asc");
    expect(useUserOrdersFilter().selectedDateFilterType.value).toMatchObject({
      startDate: "2026-11-01",
      endDate: "2026-11-30",
    });
    expect(useUserOrdersFilter().appliedFilterData.value).toMatchObject({
      statuses: ["Completed"],
      startDate: "2026-11-01",
      endDate: "2026-11-30",
    });
  });

  it("opens without the filters of an earlier visit when the link holds none", async () => {
    route.query = { status: "Completed" };
    mountOrders().unmount();
    await flushPromises();

    route.query = {};
    mountOrders();
    await flushPromises();

    expect(lastFilterExpression()).toBe("");
    expect(useUserOrdersFilter().isFilterEmpty.value).toBe(true);
  });

  it("ignores malformed values in the link", async () => {
    route.query = { startDate: "2026-13-45", endDate: "yesterday", page: "abc", sort: "secret:asc" };

    mountOrders();
    await flushPromises();

    expect(lastFilterExpression()).toBe("");
    expect(requestedPages.at(-1)).toBe(1);
    expect(sort.value.toString()).toBe(DEFAULT_SORT.toString());
  });

  it("writes the applied filters to the link, leaving out what is empty", async () => {
    mountOrders();
    await flushPromises();

    const { filterData, applyFilters } = useUserOrdersFilter();
    filterData.value = { statuses: ["Completed"], customerNames: [], startDate: "2026-11-01", endDate: "2026-11-30" };
    applyFilters();
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({
      query: { status: ["Completed"], startDate: "2026-11-01", endDate: "2026-11-30" },
    });
    expect(lastFilterExpression()).toContain(CREATED_IN_NOVEMBER);
  });

  it("removes the filters from the link on reset", async () => {
    route.query = { startDate: "2026-11-01", endDate: "2026-11-30", utm_source: "mail" };

    mountOrders();
    await flushPromises();

    useUserOrdersFilter().resetFilters();
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({ query: { utm_source: "mail" } });
    expect(lastFilterExpression()).toBe("");
  });

  it("reloads the orders when the scope changes, also on a list with nothing applied", async () => {
    mountOrders();
    await flushPromises();
    fetchOrders.mockClear();

    orderScope.value = "organization";
    await flushPromises();

    expect(fetchOrders).toHaveBeenCalledTimes(1);
    expect(fetchOrders.mock.lastCall?.[0]).toBe("organization");
  });

  it("asks again for the same list after a failed request", async () => {
    const errorHandler = vi.fn();
    fetchOrders.mockRejectedValueOnce(new Error("network"));
    route.query = { keyword: "SKU1" };

    mountOrders({}, errorHandler);
    await flushPromises();
    expect(errorHandler).toHaveBeenCalled();
    fetchOrders.mockClear();

    route.query = { keyword: "SKU1" };
    await flushPromises();

    expect(fetchOrders).toHaveBeenCalledTimes(1);
    expect(lastFilterExpression()).toContain("SKU1");
  });

  it("still retries the last search when an older request fails after it", async () => {
    const rejects: ((reason: Error) => void)[] = [];
    fetchOrders.mockImplementation(() => new Promise((_, reject) => rejects.push(reject)));

    route.query = { keyword: "SKU1" };
    mountOrders({}, vi.fn());
    route.query = { keyword: "SKU2" };
    await flushPromises();
    expect(rejects).toHaveLength(2);

    rejects[1](new Error("network"));
    await flushPromises();
    rejects[0](new Error("network"));
    await flushPromises();

    route.query = { keyword: "SKU2" };
    await flushPromises();

    expect(fetchOrders).toHaveBeenCalledTimes(3);
    expect(lastFilterExpression()).toContain("SKU2");
  });

  it("opens with only the product search asked for from the items view", async () => {
    useUserOrdersFilter().restoreFilters({ statuses: ["Completed"], customerNames: [] });

    mountOrders({ initialKeyword: "SKU1" });
    await flushPromises();

    expect(lastFilterExpression()).toContain("SKU1");
    expect(route.query).toEqual({ keyword: "SKU1" });
  });

  it("moves to the last page when the link names a page past the end", async () => {
    route.query = { page: "5" };
    mountOrders();
    await flushPromises();
    expect(requestedPages.at(-1)).toBe(5);

    pages.value = 2;
    await flushPromises();

    expect(requestedPages.at(-1)).toBe(2);
    expect(route.query).toEqual({ page: "2" });
  });

  it("drops the one-off product search from the link when the list goes away for the items view", async () => {
    mountOrders({ initialKeyword: "SKU1" }).unmount();
    await flushPromises();

    expect(route.query.keyword).toBeUndefined();

    mountOrders({ initialKeyword: "" });
    await flushPromises();

    expect(lastFilterExpression()).not.toContain("SKU1");
  });

  it("takes the list out of the link when it goes away for the items view", async () => {
    route.query = { status: "Completed", page: "2", utm_source: "mail" };
    const wrapper = mountOrders();
    await flushPromises();

    wrapper.unmount();
    await flushPromises();

    expect(route.query).toEqual({ utm_source: "mail" });
  });

  it("leaves the link of the next page alone when the list goes away with its route", async () => {
    route.query = { status: "Completed" };
    const wrapper = mountOrders();
    await flushPromises();
    replace.mockClear();

    route.name = "Dashboard";
    wrapper.unmount();
    await flushPromises();
    route.name = "Orders";

    expect(replace).not.toHaveBeenCalled();
  });

  it("opens with the filters popover matching the applied filters, not a draft left from an earlier visit", async () => {
    const { filterData, isFilterDirty } = useUserOrdersFilter();
    filterData.value = { statuses: ["Pending"], customerNames: [] };

    mountOrders();
    await flushPromises();

    expect(filterData.value.statuses).toEqual([]);
    expect(isFilterDirty.value).toBe(false);
  });
});
