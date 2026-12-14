import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h, ref } from "vue";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { provideBlockChrome } from "@/shared/dashboard";
import { VcCheckbox } from "@/ui-kit/components/atoms";
import { VcTabSwitch } from "@/ui-kit/components/molecules";
import { facets as ordersPageFacets } from "../../composables/useUserOrders";
import OrdersTable from "../orders/orders-table.vue";
import RecentOrdersWidget from "./recent-orders-widget.vue";
import type { ILayoutBlockChromeType } from "@/shared/dashboard";

const getOrders = vi.hoisted(() => vi.fn());

vi.mock("@/core/api/graphql/orders/queries/getOrders", () => ({ getOrders }));
vi.mock("@/core/globals", async () => {
  const { createI18n } = await import("@/i18n");
  return {
    globals: { storeId: "B2B-store", cultureName: "en-US", currencyCode: "USD", i18n: createI18n("en-US", "USD") },
  };
});
vi.mock("@/core/utilities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/utilities")>()),
  Logger: { error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));
vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getModuleSettings: () => ({}) }),
}));
vi.mock("../../composables/useOrderNavigation", () => ({
  useOrderNavigation: () => ({ goToOrderDetails: vi.fn() }),
}));
vi.mock("vue-i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("vue-i18n")>()),
  useI18n: () => ({ t: (key: string) => key }),
}));

const order = (id: string, status = "New") => ({ id, number: `CO-${id}`, status, createdDate: "2026-10-01" });

const STATUS_FACET = {
  name: "status",
  terms: [
    { term: "New", label: "New", count: 3 },
    { term: "Processing", label: "Processing", count: 1200 },
  ],
};

function response(items: unknown[], facets = [STATUS_FACET]) {
  return { totalCount: items.length, items, term_facets: facets };
}

/** The saved row cap a layout hands its blocks; `undefined` renders the widget outside any layout. */
const savedRows = ref<number | undefined>(undefined);
const editing = ref(false);
const draftHiddenTabs = ref<string[]>([]);
const savedHiddenTabs = ref<string[]>([]);
const updateSettings = vi.fn((patch: { hiddenTabs?: readonly string[] }) => {
  if (patch.hiddenTabs) {
    draftHiddenTabs.value = [...patch.hiddenTabs];
  }
});

function chrome(): ILayoutBlockChromeType {
  return {
    draggable: computed(() => false),
    grabbed: computed(() => false),
    title: computed(() => "Recent orders"),
    hide: vi.fn(),
    handleKeydown: vi.fn(),
    handleBlur: vi.fn(),
    editing: computed(() => editing.value),
    settings: computed(() => ({ maxRows: savedRows.value, hiddenTabs: draftHiddenTabs.value })),
    savedSettings: computed(() => ({ maxRows: savedRows.value, hiddenTabs: savedHiddenTabs.value })),
    maxRows: computed(() => undefined),
    updateSettings,
  };
}

// As a layout block renders it: the block provides the chrome, the widget reads its saved row cap.
const InLayout = defineComponent({
  setup() {
    provideBlockChrome(chrome());
    return () => h(RecentOrdersWidget, { title: "Recent orders" });
  },
});

function mountWidget(inLayout = true) {
  return mount(inLayout ? InLayout : RecentOrdersWidget, {
    global: {
      // The real tab switch: the chosen chip lives in its markup.
      components: { VcCheckbox, VcTabSwitch },
      stubs: {
        VcWidget: { template: '<div class="widget"><slot name="append" /><slot name="default-container" /></div>' },
        VcEmptyView: {
          props: ["text", "description", "variant", "icon"],
          template: `
            <div class="empty-view" :data-variant="variant" :data-icon="icon" :data-description="description">
              {{ text }}<slot name="button" />
            </div>
          `,
        },
        OrdersTable: true,
        VcLink: true,
        VcIcon: true,
        VcButton: { template: '<button class="cta"><slot /></button>' },
        // VcCheckbox renders its label in the tooltip trigger.
        VcTooltip: { template: '<span><slot name="trigger" /></span>' },
      },
      mocks: { $t: (key: string) => key },
    },
  });
}

const chips = (wrapper: ReturnType<typeof mountWidget>) =>
  wrapper.findAll(".recent-orders-widget__filter .vc-tab-switch button").map((chip) => chip.text());

// [label, checked]
const toggles = (wrapper: ReturnType<typeof mountWidget>) =>
  wrapper
    .findAll(".recent-orders-widget__toggles .vc-checkbox")
    .map((box) => [box.text(), box.classes("vc-checkbox--checked")]);

// The chrome refs and the spy are shared: unmount after each test.
enableAutoUnmount(afterEach);

beforeEach(() => {
  savedRows.value = 5;
  editing.value = false;
  draftHiddenTabs.value = [];
  savedHiddenTabs.value = [];
  getOrders.mockReset().mockResolvedValue(response([order("1"), order("2", "Processing")]));
  ordersPageFacets.value = undefined;
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("RecentOrdersWidget", () => {
  it("lists the user's orders in the current store newest first, faceted by status, as many as the saved row cap", async () => {
    savedRows.value = 3;

    const wrapper = mountWidget();
    await flushPromises();

    expect(getOrders).toHaveBeenCalledTimes(1);
    expect(getOrders).toHaveBeenCalledWith(
      { first: 3, sort: "createdDate:desc", filter: 'storeid:"B2B-store"', facet: "status" },
      SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    );
    expect(wrapper.findComponent(OrdersTable).props()).toMatchObject({
      orders: [order("1"), order("2", "Processing")],
      orderScope: "private",
      loading: false,
    });
  });

  it("shows five outside a layout", async () => {
    mountWidget(false);
    await flushPromises();

    expect(getOrders).toHaveBeenCalledWith(expect.objectContaining({ first: 5 }), SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT);
  });

  // The cap is a query variable, applied when the layout is saved — a saved change refetches.
  it("follows a newly saved row cap", async () => {
    mountWidget();
    await flushPromises();

    savedRows.value = 10;
    await flushPromises();

    expect(getOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ first: 10 }),
      SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    );
  });

  // As many placeholders as rows to come, so the block keeps its height when the orders arrive.
  it("draws as many placeholder rows as it will list orders", () => {
    savedRows.value = 3;

    const wrapper = mountWidget();

    expect(wrapper.findComponent(OrdersTable).props()).toMatchObject({ loading: true, skeletonRows: 3 });
  });

  it("offers a chip per status the orders carry, after the baseline, without counts", async () => {
    const wrapper = mountWidget();
    await flushPromises();

    expect(chips(wrapper)).toEqual(["shared.account.dashboard.recent_orders.filter_all", "New", "Processing"]);
  });

  it("offers only the statuses the saved layout keeps", async () => {
    savedHiddenTabs.value = ["New"];

    const wrapper = mountWidget();
    await flushPromises();

    expect(chips(wrapper)).toEqual(["shared.account.dashboard.recent_orders.filter_all", "Processing"]);
  });

  it("turns the chips into a checkbox per status in edit mode, checked = offered", async () => {
    editing.value = true;
    draftHiddenTabs.value = ["Processing"];

    const wrapper = mountWidget();
    await flushPromises();

    expect(chips(wrapper)).toEqual([]);
    expect(toggles(wrapper)).toEqual([
      ["New", true],
      ["Processing", false],
    ]);

    await wrapper.findAll(".recent-orders-widget__toggles input")[0].setValue(false);
    expect(updateSettings).toHaveBeenLastCalledWith({ hiddenTabs: ["Processing", "New"] });
  });

  it("names the status checkboxes as a group", async () => {
    editing.value = true;

    const wrapper = mountWidget();
    await flushPromises();

    const group = wrapper.find(".recent-orders-widget__toggles");
    expect(group.element.tagName).toBe("FIELDSET");
    expect(group.attributes("aria-label")).toBe("shared.account.dashboard.recent_orders.statuses_label");
  });

  it("keeps an unsaved toggle in the draft", async () => {
    editing.value = true;

    const wrapper = mountWidget();
    await flushPromises();
    const requests = getOrders.mock.calls.length;

    await wrapper.findAll(".recent-orders-widget__toggles input")[0].setValue(false);
    await flushPromises();

    expect(toggles(wrapper)).toEqual([
      ["New", false],
      ["Processing", true],
    ]);
    expect(getOrders).toHaveBeenCalledTimes(requests);

    editing.value = false;
    await flushPromises();

    expect(chips(wrapper)).toEqual(["shared.account.dashboard.recent_orders.filter_all", "New", "Processing"]);
  });

  it("keeps a hidden status the orders do not carry now when edit mode begins and when the statuses arrive", async () => {
    getOrders.mockResolvedValue(response([], []));
    editing.value = true;
    draftHiddenTabs.value = ["Cancelled"];

    mountWidget();
    await flushPromises();

    getOrders.mockResolvedValue(response([order("1")]));
    savedRows.value = 7;
    await flushPromises();

    expect(updateSettings).not.toHaveBeenCalled();
    expect(draftHiddenTabs.value).toEqual(["Cancelled"]);
  });

  it("keeps a hidden status the orders do not carry now when another status is toggled", async () => {
    editing.value = true;
    draftHiddenTabs.value = ["Cancelled"];

    const wrapper = mountWidget();
    await flushPromises();

    await wrapper.findAll(".recent-orders-widget__toggles input")[0].setValue(false);

    expect(updateSettings).toHaveBeenLastCalledWith({ hiddenTabs: ["Cancelled", "New"] });
  });

  it("falls back to every status when the chosen one is hidden by a save", async () => {
    const wrapper = mountWidget();
    await flushPromises();
    await wrapper.findAll(".recent-orders-widget__filter .vc-tab-switch button")[2].trigger("click");
    await flushPromises();

    savedHiddenTabs.value = ["Processing"];
    await flushPromises();

    expect(getOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ filter: 'storeid:"B2B-store"' }),
      SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    );
  });

  it("offers no chips while the orders carry no status", async () => {
    getOrders.mockResolvedValue(response([], []));

    const wrapper = mountWidget();
    await flushPromises();

    expect(wrapper.find(".recent-orders-widget__filter").exists()).toBe(false);
  });

  it("lists only the chosen status, and every status again from the baseline chip", async () => {
    const wrapper = mountWidget();
    await flushPromises();

    await wrapper.findAll(".recent-orders-widget__filter .vc-tab-switch button")[2].trigger("click");
    await flushPromises();
    expect(getOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ filter: 'storeid:"B2B-store" status:"Processing"', facet: "status" }),
      SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    );

    await wrapper.findAll(".recent-orders-widget__filter .vc-tab-switch button")[0].trigger("click");
    await flushPromises();
    expect(getOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ filter: 'storeid:"B2B-store"' }),
      SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    );
  });

  // A user who never ordered gets the way to the catalog, as the dashboard always offered.
  it("invites a user with no orders to shop", async () => {
    getOrders.mockResolvedValue(response([], []));

    const wrapper = mountWidget();
    await flushPromises();

    const emptyView = wrapper.find(".empty-view");
    expect(emptyView.attributes("data-variant")).toBeUndefined();
    expect(emptyView.attributes("data-icon")).toBe("orders");
    expect(emptyView.attributes("data-description")).toBe(
      "shared.account.dashboard.recent_orders.empty_states.no_data.description",
    );
    expect(emptyView.text()).toContain("shared.account.dashboard.recent_orders.empty_states.no_data.title");
    expect(wrapper.find(".empty-view .cta").exists()).toBe(true);
    expect(wrapper.findComponent(OrdersTable).exists()).toBe(false);
  });

  // With a status chosen, nothing found means "none in this status", not "never ordered".
  it("says when the chosen status has no orders", async () => {
    const wrapper = mountWidget();
    await flushPromises();
    getOrders.mockResolvedValue(response([]));

    await wrapper.findAll(".recent-orders-widget__filter .vc-tab-switch button")[1].trigger("click");
    await flushPromises();

    const emptyView = wrapper.find(".empty-view");
    expect(emptyView.attributes("data-variant")).toBe("search");
    expect(emptyView.attributes("data-description")).toBe(
      "shared.account.dashboard.recent_orders.empty_states.no_results.description",
    );
    expect(emptyView.text()).toBe("shared.account.dashboard.recent_orders.no_results");
    expect(wrapper.find(".empty-view .cta").exists()).toBe(false);
  });

  // The widget names its own failure, so the app-wide error notification stays quiet, as it does for the cards.
  it("replaces the list with an error when the orders cannot be read, without the app's error notification", async () => {
    getOrders.mockRejectedValue(new Error("network"));

    const wrapper = mountWidget();
    await flushPromises();

    expect(getOrders).toHaveBeenCalledWith(expect.anything(), SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT);
    expect(wrapper.find(".empty-view").attributes("data-variant")).toBe("error");
    expect(wrapper.find(".empty-view").attributes("data-description")).toBe(
      "shared.account.dashboard.recent_orders.empty_states.load_failed.description",
    );
    expect(wrapper.find(".empty-view").text()).toContain("shared.account.dashboard.recent_orders.load_failed");
    expect(wrapper.findComponent(OrdersTable).exists()).toBe(false);
  });

  // Before a first successful load there are no status chips, so the error view carries the only retry.
  it("retries a failed load from the error view", async () => {
    getOrders.mockRejectedValueOnce(new Error("network"));

    const wrapper = mountWidget();
    await flushPromises();

    const retry = wrapper.get(".empty-view .cta");
    expect(retry.text()).toBe("shared.account.dashboard.recent_orders.retry_button");

    let answer: (value: unknown) => void = () => {};
    getOrders.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));

    await retry.trigger("click");

    expect(getOrders).toHaveBeenCalledTimes(2);
    expect(wrapper.find(".empty-view").exists()).toBe(false);
    expect(wrapper.find(".cta").exists()).toBe(false);

    answer(response([order("1")]));
    await flushPromises();

    expect(wrapper.find(".empty-view").exists()).toBe(false);
    expect(wrapper.findComponent(OrdersTable).props("orders")).toEqual([order("1")]);
  });

  // A chip clicked while the previous list is still loading must not be overwritten when that list lands late.
  it("keeps the latest request's orders when an earlier one answers last", async () => {
    let answerFirst: (value: unknown) => void = () => {};
    getOrders.mockReset();
    getOrders.mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)));
    getOrders.mockResolvedValue(response([order("9", "Processing")]));

    const wrapper = mountWidget();
    savedRows.value = 7;
    await flushPromises();

    answerFirst(response([order("1")]));
    await flushPromises();

    expect(wrapper.findComponent(OrdersTable).props("orders")).toEqual([order("9", "Processing")]);
  });

  // The Orders page keeps its facets module-global (useUserOrders); a dashboard widget writing there would leak its
  // statuses into that page's filter.
  it("leaves the Orders page's facet state alone", async () => {
    mountWidget();
    await flushPromises();

    expect(ordersPageFacets.value).toBeUndefined();
  });
});
