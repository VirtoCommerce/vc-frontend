import { mount, RouterLinkStub } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { VcItemCard } from "@/ui-kit/components/molecules";
import PurchaseRequests from "./purchase-requests.vue";
import type { VueWrapper } from "@vue/test-utils";

const routerPush = vi.fn();

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: routerPush }),
}));

vi.mock("@/core/composables/usePageHead", () => ({
  usePageHead: vi.fn(),
}));

vi.mock("@/modules/purchase-requests/composables/usePurchaseRequests", () => ({
  usePurchaseRequests: () => ({
    loading: ref(false),
    purchaseRequests: ref([
      { id: "pr-1", number: "PR-0001", createdDate: new Date("2026-01-01") },
      { id: "pr-2", number: "PR-0002", createdDate: new Date("2026-01-02") },
    ]),
    pages: ref(1),
    page: ref(1),
    sort: ref({ column: "createdDate", direction: "desc" }),
  }),
}));

vi.mock("@/modules/purchase-requests/components/from-file.vue", () => ({
  default: defineComponent({ name: "FromFile", setup: () => () => h("div") }),
}));

const VcWidgetStub = defineComponent({
  name: "VcWidget",

  setup(_, { slots }) {
    return () => h("div", slots["default-container"]?.());
  },
});

const VcTableStub = defineComponent({
  name: "VcTable",
  props: { items: { type: Array, default: () => [] } },

  setup(props, { slots }) {
    return () =>
      h("table", [
        h("tbody", slots["desktop-body"]?.()),
        h(
          "div",
          { "data-test-id": "mobile" },
          props.items.map((item) => slots["mobile-item"]?.({ item })),
        ),
      ]);
  },
});

function createComponent() {
  return mount(PurchaseRequests, {
    global: {
      mocks: { $t: (key: string) => key, $d: String },
      components: { VcItemCard },
      stubs: {
        VcWidget: VcWidgetStub,
        VcTable: VcTableStub,
        VcTypography: true,
        VcEmptyView: true,
        RouterLink: RouterLinkStub,
      },
    },
  });
}

function secondRow(wrapper: VueWrapper) {
  return wrapper.findAll("tbody tr")[1];
}

async function pressKey(wrapper: VueWrapper, key: string): Promise<KeyboardEvent> {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

  secondRow(wrapper).element.dispatchEvent(event);
  await nextTick();

  return event;
}

describe("PurchaseRequests", () => {
  beforeEach(() => {
    routerPush.mockClear();
  });

  it("opens a purchase request when its row is clicked", async () => {
    const wrapper = createComponent();

    await secondRow(wrapper).trigger("click");

    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledWith({ name: "PurchaseRequest", params: { purchaseRequestId: "pr-2" } });
  });

  it.each([
    ["Enter", "Enter"],
    ["Space", " "],
  ])("opens a purchase request exactly once when %s is pressed on its focused row", async (key) => {
    const wrapper = createComponent();

    await pressKey(wrapper, key);

    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledWith({ name: "PurchaseRequest", params: { purchaseRequestId: "pr-2" } });
  });

  it.each([
    ["Enter", "Enter"],
    ["Space", " "],
  ])("stops the browser acting on %s itself", async (_label, key) => {
    const event = await pressKey(createComponent(), key);

    expect(event.defaultPrevented).toBe(true);
  });

  it("exposes every row to keyboard users", () => {
    const rows = createComponent().findAll("tbody tr");

    expect(rows).toHaveLength(2);

    for (const row of rows) {
      expect(row.attributes("tabindex")).toBe("0");
    }
  });

  it("links each phone card to its purchase request", () => {
    const wrapper = createComponent();
    const links = wrapper.findAllComponents(RouterLinkStub);

    expect(links.map((link) => [link.text(), link.props("to")])).toEqual([
      ["PR-0001", { name: "PurchaseRequest", params: { purchaseRequestId: "pr-1" } }],
      ["PR-0002", { name: "PurchaseRequest", params: { purchaseRequestId: "pr-2" } }],
    ]);
    expect(wrapper.findComponent(VcItemCard).props("description")).toBe(String(new Date("2026-01-01")));
  });
});
