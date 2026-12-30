import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createWrapperFactory } from "@/core/utilities/tests";
import { VcLineItem, VcLineItems } from "@/ui-kit/components/molecules";
import OrderLineItems from "./order-line-items.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

vi.mock("vue-i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("vue-i18n")>()),
  useI18n: () => ({
    t: (key: string, params?: { quantity?: string }) => `${key} ${params?.quantity ?? ""}`,
    n: String,
  }),
}));

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

const createWrapper = createWrapperFactory(mount, OrderLineItems, {
  global: {
    mocks: { $t: (key: string) => key },
    components: { VcLineItems, VcLineItem },
    stubs: {
      VcAddToCart: true,
      VcImage: true,
      VcProductTitle: true,
    },
  },
});

describe("OrderLineItems", () => {
  it("shows each line's quantity as text in a compact card", () => {
    const items = [{ id: "line-1", name: "Bolt", quantity: 3, product: { id: "product-1" } } as OrderLineItemType];
    const wrapper = createWrapper({ props: { items } });

    expect(wrapper.get('[data-test-id="line-item-unit-price"]').text()).toBe("ui_kit.labels.quantity_value 3");
  });
});
