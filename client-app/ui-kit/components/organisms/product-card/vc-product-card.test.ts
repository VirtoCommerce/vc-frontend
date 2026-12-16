import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import VcProductCard from "./vc-product-card.vue";
import type { VueWrapper } from "@vue/test-utils";

enableAutoUnmount(afterEach);

type CardPropsType = InstanceType<typeof VcProductCard>["$props"];
type RowCellType = "before-title" | "stock";

function cardSlots(cells: RowCellType[]) {
  return {
    media: () => h("img", { "data-part": "photo", alt: "" }),
    actions: () => h("button", { "data-part": "actions" }),
    default: () => h("button", { "data-part": "add-to-cart" }),
    ...Object.fromEntries(cells.map((cell) => [cell, () => h("span", cell)])),
  };
}

function mountCard(viewMode: CardPropsType["viewMode"], cells: RowCellType[] = []) {
  return mount(VcProductCard, { props: { viewMode }, slots: cardSlots(cells) });
}

function actions(wrapper: VueWrapper): Element {
  const found = wrapper.findAll("[data-part='actions']");

  expect(found).toHaveLength(1);

  return found[0].element;
}

function isInMedia(wrapper: VueWrapper): boolean {
  return actions(wrapper).parentElement?.classList.contains("vc-product-card__media") ?? false;
}

function isInActionsCell(wrapper: VueWrapper): boolean {
  return actions(wrapper).parentElement?.classList.contains("vc-product-card__actions") ?? false;
}

function isAfterAddToCart(wrapper: VueWrapper): boolean {
  const addToCart = wrapper.get("[data-part='add-to-cart']").element;

  return !!(addToCart.compareDocumentPosition(actions(wrapper)) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe("VcProductCard quick actions", () => {
  it("stay in the media box of a list row with neither a line above the title nor a stock cell", () => {
    const wrapper = mountCard("list");

    expect(isInMedia(wrapper)).toBe(true);
    expect(isAfterAddToCart(wrapper)).toBe(false);
  });

  it("follow the add-to-cart in a list row with a line above the title", () => {
    const wrapper = mountCard("list", ["before-title"]);

    expect(isInActionsCell(wrapper)).toBe(true);
    expect(isAfterAddToCart(wrapper)).toBe(true);
  });

  it("follow the add-to-cart in a list row with a stock cell", () => {
    const wrapper = mountCard("list", ["stock"]);

    expect(isInActionsCell(wrapper)).toBe(true);
    expect(isAfterAddToCart(wrapper)).toBe(true);
  });

  it("leave out the actions cell of a list row whose actions slot is not filled", () => {
    const wrapper = mount(VcProductCard, { props: { viewMode: "list" }, slots: { stock: () => h("span", "stock") } });

    expect(wrapper.find(".vc-product-card__actions").exists()).toBe(false);
  });

  it("follow the add-to-cart once a stock cell appears after mount, and go back when it goes", async () => {
    const hasStock = ref(false);
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(VcProductCard, { viewMode: "list" }, cardSlots(hasStock.value ? ["stock"] : []));
        },
      }),
    );

    expect(isInMedia(wrapper)).toBe(true);

    hasStock.value = true;
    await nextTick();

    expect(isAfterAddToCart(wrapper)).toBe(true);

    hasStock.value = false;
    await nextTick();

    expect(isInMedia(wrapper)).toBe(true);
  });

  it("stay in the media box of a grid card, whatever it fills", () => {
    expect(isInMedia(mountCard("grid", ["before-title", "stock"]))).toBe(true);
  });

  it("stay in the media box of an item, whatever it fills", () => {
    expect(isInMedia(mountCard("item", ["before-title", "stock"]))).toBe(true);
  });
});
