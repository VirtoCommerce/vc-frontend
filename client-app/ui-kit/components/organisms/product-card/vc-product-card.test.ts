import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createCommentVNode, createTextVNode, defineComponent, h, nextTick, ref } from "vue";
import VcProductCard from "./vc-product-card.vue";
import type { VueWrapper } from "@vue/test-utils";

enableAutoUnmount(afterEach);

type CardPropsType = InstanceType<typeof VcProductCard>["$props"];
type RowCellType = "eyebrow" | "status";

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
  it("stay in the media box of a list row with neither a line above the title nor a status cell", () => {
    const wrapper = mountCard("list");

    expect(isInMedia(wrapper)).toBe(true);
    expect(isAfterAddToCart(wrapper)).toBe(false);
  });

  it("follow the add-to-cart in a list row with a line above the title", () => {
    const wrapper = mountCard("list", ["eyebrow"]);

    expect(isInActionsCell(wrapper)).toBe(true);
    expect(isAfterAddToCart(wrapper)).toBe(true);
  });

  it("follow the add-to-cart in a list row with a status cell", () => {
    const wrapper = mountCard("list", ["status"]);

    expect(isInActionsCell(wrapper)).toBe(true);
    expect(isAfterAddToCart(wrapper)).toBe(true);
  });

  it("leave out the actions cell of a list row whose actions slot is not filled", () => {
    const wrapper = mount(VcProductCard, { props: { viewMode: "list" }, slots: { status: () => h("span", "status") } });

    expect(wrapper.find(".vc-product-card__actions").exists()).toBe(false);
  });

  it("follow the add-to-cart once a status cell appears after mount, and go back when it goes", async () => {
    const hasStatus = ref(false);
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(VcProductCard, { viewMode: "list" }, cardSlots(hasStatus.value ? ["status"] : []));
        },
      }),
    );

    expect(isInMedia(wrapper)).toBe(true);

    hasStatus.value = true;
    await nextTick();

    expect(isAfterAddToCart(wrapper)).toBe(true);

    hasStatus.value = false;
    await nextTick();

    expect(isInMedia(wrapper)).toBe(true);
  });

  it("stay in the media box of a grid card, whatever it fills", () => {
    expect(isInMedia(mountCard("grid", ["eyebrow", "status"]))).toBe(true);
  });

  it("stay in the media box of an item, whatever it fills", () => {
    expect(isInMedia(mountCard("item", ["eyebrow", "status"]))).toBe(true);
  });
});

describe("VcProductCard eyebrow and status that render nothing", () => {
  const emptySlots = {
    ...cardSlots([]),
    eyebrow: () => [createTextVNode("  ")],
    status: () => [createCommentVNode("v-if", true)],
  };

  it("leave a list row's layout as if they were not passed", () => {
    const wrapper = mount(VcProductCard, { props: { viewMode: "list" }, slots: emptySlots });

    expect(wrapper.classes()).not.toContain("vc-product-card--with-eyebrow");
    expect(wrapper.classes()).not.toContain("vc-product-card--with-status");
    expect(wrapper.find(".vc-product-card__eyebrow").exists()).toBe(false);
    expect(wrapper.find(".vc-product-card__status").exists()).toBe(false);
    expect(isInMedia(wrapper)).toBe(true);
  });

  it("keep the empty eyebrow's place in the grid", () => {
    const wrapper = mount(VcProductCard, { props: { viewMode: "grid" }, slots: emptySlots });

    expect(wrapper.find(".vc-product-card__eyebrow").exists()).toBe(true);
    expect(wrapper.find(".vc-product-card__status").exists()).toBe(false);
  });
});
