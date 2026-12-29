import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";
import { createWrapperFactory } from "@/core/utilities/tests";
import { MISSION_STATUS } from "../composables";
import SkuMissionModal from "./sku-mission-modal.vue";
import type { MissionDataType } from "../composables";
import QuantityControl from "@/shared/common/components/quantity-control.vue";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

vi.mock("@/shared/cart/composables", () => ({
  useShortCart: () => ({ cart: ref({ items: [] }), changing: ref(false), updateItemCartQuantity: vi.fn() }),
}));

vi.mock("@/shared/catalog/components", () => ({
  InStock: { name: "InStock", template: "<span />" },
  CountInCart: { name: "CountInCart", props: ["productId", "currency"], template: "<span />" },
}));

vi.mock("@/shared/modal", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useCloseModalOnRouteChange: () => {},
}));

vi.mock("../composables", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useMissionCard: () => ({
    view: computed(() => ({ title: "title", rewardPoints: 1, dateSeverity: "neutral", dateLabel: "date" })),
    formatCurrency: (amount: number) => `$${amount}`,
  }),
}));

const createWrapper = createWrapperFactory(mount, SkuMissionModal, {
  global: {
    stubs: {
      VcModal: { template: "<div><slot /></div>" },
      VcChip: true,
      VcIcon: true,
      VcButton: true,
      MissionDateBadge: true,
      QuantityControl: true,
      VcLineItems: {
        name: "VcLineItems",
        props: ["items", "mobileView"],
        template: `<div><div v-for="item in items" :key="item.id">
          <slot :item="item" />
          <div v-if="$slots.status" data-test-id="status"><slot name="status" :item="item" /></div>
        </div></div>`,
      },
    },
  },
});

function mountModal(status?: string) {
  const mission = {
    status,
    items: [
      {
        productId: "product-1",
        targetQuantity: 2,
        currentQuantity: 0,
        product: { name: "Bolt", price: { actual: { amount: 10, currency: { code: "EUR" } } } },
      },
    ],
  } as unknown as MissionDataType;

  return createWrapper({ props: { mission } });
}

describe("SkuMissionModal products", () => {
  it("shows compact cards on a phone", () => {
    expect(mountModal().getComponent({ name: "VcLineItems" }).props("mobileView")).toBe("compact");
  });

  it("puts the stock and the cart count of the row's currency in the status", () => {
    const status = mountModal().get('[data-test-id="status"]');

    expect(status.findComponent({ name: "InStock" }).exists()).toBe(true);
    expect(status.getComponent({ name: "CountInCart" }).props()).toEqual({ productId: "product-1", currency: "EUR" });
  });

  it("shows neither the quantity nor the status in a completed mission", () => {
    const wrapper = mountModal(MISSION_STATUS.Completed);

    expect(wrapper.findComponent(QuantityControl).exists()).toBe(false);
    expect(wrapper.find('[data-test-id="status"]').exists()).toBe(false);
  });
});
