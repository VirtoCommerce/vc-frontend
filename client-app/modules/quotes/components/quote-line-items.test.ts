import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createWrapperFactory } from "@/core/utilities/tests";
import { VcInputDetails } from "@/ui-kit/components/atoms";
import { VcButton, VcInput, VcLineItem } from "@/ui-kit/components/molecules";
import { VcAddToCart, VcQuantityStepper } from "@/ui-kit/components/organisms";
import QuoteLineItems from "./quote-line-items.vue";
import type { MoneyType, QuoteItemType } from "../api/graphql/types";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

function createWrapper(mode: "stepper" | "button") {
  return createWrapperFactory(mount, QuoteLineItems, {
    global: {
      components: { VcQuantityStepper, VcAddToCart, VcInput, VcInputDetails, VcButton },
      mocks: { $cfg: { product_quantity_control: mode } },
      stubs: {
        VcLineItems: { template: "<div><slot name='line-items' /></div>" },
        VcLineItem: { template: "<div><slot /></div>" },
        VcAlert: true,
        VcLabel: true,
        VcIcon: true,
        VcTooltip: { template: '<div><slot name="trigger" /></div>' },
        ConfigurationItems: true,
      },
    },
  })({ props: { items: [{ id: "quote-item-1", productId: "product-1" } as QuoteItemType] } });
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 50));
}

describe("QuoteLineItems quantity without a tier quantity", () => {
  it("announces the invalid state with the text that explains it", async () => {
    const wrapper = createWrapper("stepper");
    await settle();

    const input = wrapper.get("input");
    const describedBy = input.attributes("aria-describedby");

    expect(input.attributes("aria-invalid")).toBe("true");
    expect(describedBy).toBeTruthy();
    expect(wrapper.get(`#${describedBy}`).text()).not.toBe("");
  });

  it("does not mark the button-mode field invalid without a message to describe it", async () => {
    const wrapper = createWrapper("button");
    await settle();

    expect(wrapper.get("input").attributes("aria-invalid")).toBeUndefined();
  });
});

function money(amount: number): MoneyType {
  return { amount, formattedAmount: `$${amount}` } as MoneyType;
}

function mountWithPrices(readonly = false) {
  return createWrapperFactory(mount, QuoteLineItems, {
    global: {
      mocks: { $cfg: { product_quantity_control: "stepper" } },
      stubs: {
        VcLineItems: {
          name: "VcLineItems",
          props: { mobileView: String, readonly: Boolean },
          template: "<div><slot name='line-items' /></div>",
        },
        VcLineItem: true,
      },
      components: { VcLineItem },
    },
  })({
    props: {
      readonly,
      items: [
        {
          id: "quote-item-1",
          productId: "product-1",
          listPrice: money(100),
          selectedTierPrice: { price: money(90), quantity: 2 },
        } as QuoteItemType,
      ],
    },
  });
}

describe("QuoteLineItems price per item", () => {
  it("shows the negotiated price instead of the list price", () => {
    const lineItem = mountWithPrices().findComponent({ name: "VcLineItem" });

    expect(lineItem.props("showPlacedPrice")).toBe(true);
    expect(lineItem.props("actualPrice")).toEqual(money(90));
  });

  it("shows a price per item that multiplies by the quantity to the total", () => {
    const lineItem = mountWithPrices().findComponent({ name: "VcLineItem" });
    const shownPrice: MoneyType = lineItem.props("showPlacedPrice")
      ? lineItem.props("actualPrice")
      : lineItem.props("listPrice");

    expect(shownPrice.amount * 2).toBe((lineItem.props("total") as MoneyType).amount);
  });
});

describe("QuoteLineItems compact card", () => {
  it("gets the requested quantity, for a readonly quote to show it with the price", () => {
    const wrapper = mountWithPrices(true);

    expect(wrapper.getComponent({ name: "VcLineItems" }).props()).toMatchObject({
      mobileView: "compact",
      readonly: true,
    });
    expect(wrapper.getComponent({ name: "VcLineItem" }).props("quantity")).toBe(2);
  });
});
