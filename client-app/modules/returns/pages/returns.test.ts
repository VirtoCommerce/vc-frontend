import { mount, RouterLinkStub } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { VcChip, VcItemCard } from "@/ui-kit/components/molecules";
import Returns from "./returns.vue";

const state = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { isOrganizationScope: ref(false) };
});

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, named?: { n?: string }) => (named?.n ? `${key}:${named.n}` : key),
    te: () => false,
    d: String,
    n: String,
  }),
}));

vi.mock("vue-router", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/core/composables/usePageHead", () => ({ usePageHead: vi.fn() }));
vi.mock("@/shared/account/composables/useUser", () => ({ useUser: () => ({ organization: undefined }) }));
vi.mock("@/modules/returns/components/returns-filters.vue", () => ({ default: { render: () => null } }));

vi.mock("@/modules/returns/composables/useReturnStatuses", async () => {
  const { ref } = await import("vue");
  return { useReturnStatuses: () => ({ statuses: ref([]) }) };
});

vi.mock("@/modules/returns/composables/useReturns", async () => {
  const { ref } = await import("vue");
  const item = { createdDate: "2026-01-01T00:00:00Z", customerName: "Ann Lee", itemsQuantity: 3 };

  return {
    useReturns: () => ({
      loading: ref(false),
      returns: ref([
        {
          ...item,
          id: "r-1",
          number: "RMA-1",
          status: "Draft",
          availableActions: [{ name: "edit", isAvailable: true }],
        },
        {
          ...item,
          id: "r-2",
          number: "RMA-2",
          status: "Approved",
          statusDisplayValue: "Accepted",
          availableActions: [
            { name: "edit", isAvailable: false },
            { name: "cancel", isAvailable: true },
          ],
        },
        {
          ...item,
          id: "r-3",
          number: "RMA-3",
          availableActions: [],
        },
      ]),
      keyword: ref(""),
      filter: ref({ statuses: [] }),
      isFilterEmpty: ref(true),
      canViewOrganizationReturns: ref(false),
      isOrganizationScope: state.isOrganizationScope,
    }),
  };
});

const VcTableStub = defineComponent({
  props: { items: { type: Array, default: () => [] } },

  setup(props, { slots }) {
    return () =>
      h(
        "div",
        props.items.map((item) => slots["mobile-item"]?.({ item })),
      );
  },
});

function createComponent() {
  return mount(Returns, {
    global: {
      mocks: { $t: (key: string) => key, $d: String },
      components: { VcItemCard, VcChip },
      stubs: {
        VcWidget: { template: '<div><slot name="default-container" /></div>' },
        VcTable: VcTableStub,
        VcTypography: true,
        VcInput: true,
        VcIcon: true,
        RouterLink: RouterLinkStub,
      },
    },
  });
}

function metaTexts() {
  return createComponent()
    .getComponent(VcItemCard)
    .props("meta")!
    .map(({ text }) => text);
}

describe("Returns on phones", () => {
  beforeEach(() => {
    state.isOrganizationScope.value = false;
  });

  it("links a card to the edit page only while the return can be edited", () => {
    const links = createComponent().findAllComponents(RouterLinkStub);

    expect(links.map((link) => [link.text(), link.props("to")])).toEqual([
      ["RMA-1", { name: "EditReturn", params: { returnId: "r-1" } }],
      ["RMA-2", { name: "Return", params: { returnId: "r-2" } }],
      ["RMA-3", { name: "Return", params: { returnId: "r-3" } }],
    ]);
  });

  it("names the buyer only in the organization's list", () => {
    const units = "returns.list.units:3";

    expect(metaTexts()).toEqual([units]);

    state.isOrganizationScope.value = true;

    expect(metaTexts()).toEqual(["Ann Lee", units]);
  });

  it("colours the status by its code, lets a long one wrap and shows no chip without one", () => {
    const chips = createComponent().findAllComponents(VcChip);

    expect(chips.map((chip) => [chip.text(), chip.props("color"), chip.props("nowrap")])).toEqual([
      ["Draft", "neutral", false],
      ["Accepted", "success", false],
    ]);
  });
});
