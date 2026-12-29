import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { VcItemCard } from "@/ui-kit/components/molecules";
import messages from "../locales/en.json";
import ReturnQuantityInput from "./return-quantity-input.vue";
import ReturnableItemCard from "./returnable-item-card.vue";
import type { ReturnableItemType } from "../api/graphql/types";

vi.mock("@/shared/notification", () => ({ useNotifications: () => ({}) }));

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: messages } });

const item: ReturnableItemType = {
  orderLineItemId: "line-1",
  name: "Drill",
  sku: "SKU-1",
  measureUnit: "pcs",
  orderedQuantity: 5,
  deliveredQuantity: 5,
  returnableQuantity: 4,
  isReturnable: true,
};

function mountCard(overrides: Partial<ReturnableItemType> = {}) {
  return mount(ReturnableItemCard, {
    props: { item: { ...item, ...overrides }, quantity: 2 },
    global: {
      plugins: [i18n],
      components: { VcItemCard },
      stubs: { VcIcon: true, VcImage: true, ReturnQuantityInput: true },
    },
  });
}

describe("ReturnableItemCard", () => {
  it("shows the product name as text that wraps, with no tooltip in its place", () => {
    const title = mountCard({ name: "Cordless drill" }).get('[data-test-id="item-card-custom-title"]');

    expect(title.text()).toBe("Cordless drill");
    expect(title.find("[title]").exists()).toBe(false);
  });

  it("shows the ordered and the returnable quantity with their captions", () => {
    const meta = mountCard({ orderedQuantity: 1500, returnableQuantity: 1200 }).getComponent(VcItemCard).props("meta")!;

    expect(meta.map(({ text }) => text)).toEqual(["Ordered: 1,500", "Returnable: 1,200"]);
  });

  it("asks for a quantity up to the returnable one, named after the product", () => {
    const wrapper = mountCard();
    const input = wrapper.getComponent(ReturnQuantityInput);

    expect(input.props()).toMatchObject({ modelValue: 2, max: 4, label: "Return quantity for Drill" });

    input.vm.$emit("update:modelValue", 3);

    expect(wrapper.emitted("update:quantity")).toEqual([[3]]);
  });

  it("gives the reason, undimmed, instead of the quantity for a line that cannot be returned", () => {
    const wrapper = mountCard({ isReturnable: false, ineligibilityReason: "NOT_DELIVERED" });

    expect(wrapper.findComponent(ReturnQuantityInput).exists()).toBe(false);
    expect(wrapper.text()).toContain("Not delivered yet");
    expect(wrapper.getComponent(VcItemCard).props("disabled")).toBe(false);
  });
});
