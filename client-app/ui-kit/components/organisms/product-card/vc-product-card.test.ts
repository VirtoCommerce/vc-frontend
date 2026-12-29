import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCommentVNode, createTextVNode, defineComponent, h, nextTick, ref } from "vue";
import { createI18n } from "vue-i18n";
import { VcActionMenu, VcProductActions, VcProductActionsButton } from "@/ui-kit/components/molecules";
import { POPOVER_HOST_ID } from "@/ui-kit/constants";
import VcProductCard from "./vc-product-card.vue";
import type { VueWrapper } from "@vue/test-utils";
import type { MockInstance } from "vitest";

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

describe("VcProductCard compact view", () => {
  const i18n = createI18n({
    legacy: false,
    locale: "en",
    messages: {
      en: { ui_kit: { labels: { actions: "Actions" }, accessibility: { item_actions: "Actions for {name}" } } },
    },
  });

  let popoverHost: HTMLElement;
  let warn: MockInstance<typeof console.warn>;

  beforeEach(() => {
    // Before the mount: the teleport resolves its target once.
    popoverHost = document.createElement("div");
    popoverHost.id = POPOVER_HOST_ID;
    document.body.appendChild(popoverHost);
    warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    popoverHost.remove();
    warn.mockRestore();
  });

  const actionsSlot = () => h(VcProductActions, () => h(VcProductActionsButton, { ariaLabel: "Add to list" }));

  function mountCompact(props: CardPropsType = {}, slots: Record<string, () => unknown> = { actions: actionsSlot }) {
    return mount(VcProductCard, {
      props: { viewMode: "list", mobileView: "compact", name: "Oak table", ...props },
      slots,
      attachTo: document.body,
      global: { plugins: [i18n], stubs: { VcIcon: true } },
    });
  }

  function hasMenu(wrapper: VueWrapper): boolean {
    return wrapper.findComponent(VcActionMenu).exists();
  }

  // Not nextTick(): Vue drops an event that comes in the millisecond its listener was attached.
  async function flush(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 2));
  }

  it("is off by default: no menu and no class of its own", () => {
    const wrapper = mountCompact({ mobileView: undefined });

    expect(hasMenu(wrapper)).toBe(false);
    expect(wrapper.classes()).toEqual([
      "vc-product-card",
      "vc-product-card--view-mode--list",
      "vc-product-card--background",
    ]);
  });

  it("offers the actions in a menu named after the product", async () => {
    const wrapper = mountCompact();
    const trigger = wrapper.getComponent(VcActionMenu).get<HTMLElement>("button");

    expect(trigger.attributes("aria-label")).toBe("Actions for Oak table");

    await flush();
    trigger.element.click();
    await flush();

    const items = popoverHost.querySelectorAll('[role="menu"] [role="menuitem"]');

    expect(Array.from(items, (item) => item.textContent?.trim())).toEqual(["Add to list"]);
  });

  it.each([
    ["no actions slot", {}],
    ["only a comment in it", { actions: () => [createCommentVNode("v-if", true)] }],
  ])("has no menu with %s", (_name, slots) => {
    const wrapper = mountCompact({}, slots);

    expect(wrapper.classes()).toContain("vc-product-card--mobile-view--compact");
    expect(hasMenu(wrapper)).toBe(false);
  });

  it.each(["grid", "item"] as const)("does nothing in the %s view mode", (viewMode) => {
    const wrapper = mountCompact({ viewMode, name: undefined });

    expect(hasMenu(wrapper)).toBe(false);
    expect(wrapper.classes()).not.toContain("vc-product-card--mobile-view--compact");
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns once about a menu without the product's name", async () => {
    const wrapper = mountCompact({ name: undefined });

    await wrapper.setProps({ border: true });

    expect(warn.mock.calls).toEqual([[expect.stringContaining("[VcProductCard] Set `name`")]]);
  });

  it("does not ask for a name without a menu", () => {
    mountCompact({ name: undefined }, { actions: () => [createCommentVNode("v-if", true)] });

    expect(warn).not.toHaveBeenCalled();
  });
});
