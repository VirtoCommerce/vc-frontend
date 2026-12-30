import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { createWrapperFactory } from "@/core/utilities/tests";
import { VcInputDetails } from "@/ui-kit/components/atoms";
import { VcButton, VcInput } from "@/ui-kit/components/molecules";
import { VcQuantityStepper } from "@/ui-kit/components/organisms";
import CartLineItems from "./cart-line-items.vue";
import type { LineItemType, ValidationErrorType } from "@/core/api/graphql/types";

const mocks = await vi.hoisted(async () => {
  const { ref: createRef } = await import("vue");

  return { isAuthenticated: createRef(true) };
});

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

vi.mock("@/shared/account", () => ({ useUser: () => ({ isAuthenticated: mocks.isAuthenticated }) }));

const createWrapper = createWrapperFactory(mount, CartLineItems, {
  global: {
    components: { VcQuantityStepper, VcInput, VcInputDetails, VcButton },
    mocks: { $cfg: { product_quantity_control: "stepper" } },
    stubs: {
      VcLineItems: {
        name: "VcLineItems",
        props: ["items", "mobileView"],
        template: `<div><div v-for="item in items" :key="item.id">
          <slot :item="item" />
          <div data-test-id="status"><slot name="status" :item="item" /></div>
          <div data-test-id="menu"><slot name="menu" :item="item" /></div>
          <slot name="after-content" :item="item" />
          <slot name="after-image" :item="item" />
          <slot name="after-title" :item="item" />
        </div></div>`,
      },
      VcMenuItem: { props: ["disabled"], template: "<button :disabled='disabled'><slot /></button>" },
      VcAlert: { template: "<div class='alert'><slot /></div>" },
      VcAddToCart: true,
      VcLabel: true,
      VcIcon: true,
      VcTooltip: true,
      InStock: true,
      ConfigurationItems: true,
      CartItemActions: { name: "CartItemActions", props: { saveableForLater: Boolean }, template: "<div />" },
    },
  },
});

const item = {
  id: "line-1",
  quantity: 1,
  product: { id: "product-1", minQuantity: 2, maxQuantity: 5 },
} as unknown as LineItemType;

function lineError(errorCode: string, errorMessage: string): ValidationErrorType {
  return { objectId: "line-1", objectType: "LineItem", errorCode, errorMessage };
}

async function mountWith(validationErrors: ValidationErrorType[]) {
  const wrapper = createWrapper({ props: { items: [item], validationErrors } });
  await nextTick();
  return wrapper;
}

describe("CartLineItems quantity errors", () => {
  it("marks the quantity invalid and describes it with the server message", async () => {
    const wrapper = await mountWith([lineError("PRODUCT_MIN_MAX_QTY", "You can order from 2 to 5 items")]);
    const input = wrapper.get("input");
    const describedBy = input.attributes("aria-describedby");

    expect(input.attributes("aria-invalid")).toBe("true");
    expect(describedBy).toBeTruthy();
    expect(wrapper.get(`#${describedBy}`).text()).toContain("You can order from 2 to 5 items");
  });

  it.each([
    ["PRODUCT_PACK_SIZE_LIMIT", "Order in packs of 2"],
    ["LINE_ITEM_LIMIT", "You can order maximum 999999 items."],
  ])("marks the quantity invalid when %s is the line's only error", async (errorCode, errorMessage) => {
    const wrapper = await mountWith([lineError(errorCode, errorMessage)]);
    const input = wrapper.get("input");

    expect(input.attributes("aria-invalid")).toBe("true");
    expect(wrapper.get(`#${input.attributes("aria-describedby")}`).text()).toContain(errorMessage);
  });

  it("describes but does not invalidate the quantity for a line error about something else", async () => {
    const wrapper = await mountWith([lineError("PRODUCT_PRICE_INVALID", "Price is invalid")]);
    const input = wrapper.get("input");

    expect(input.attributes("aria-invalid")).toBeUndefined();
    expect(wrapper.get(`#${input.attributes("aria-describedby")}`).text()).toContain("Price is invalid");
  });

  it("does not invalidate a line for a quantity error that belongs to another object", async () => {
    const wrapper = await mountWith([
      lineError("PRODUCT_PRICE_INVALID", "Price is invalid"),
      { ...lineError("PRODUCT_MIN_QTY", "Product quantity 1 is less than minimum 2"), objectId: "product-1" },
    ]);

    expect(wrapper.get("input").attributes("aria-invalid")).toBeUndefined();
  });

  it("leaves the quantity unmarked without line errors", async () => {
    const input = (await mountWith([])).get("input");

    expect(input.attributes("aria-invalid")).toBeUndefined();
    expect(input.attributes("aria-describedby")).toBeUndefined();
  });
});

describe("CartLineItems compact card", () => {
  const MENU_ITEM = '[data-test-id="save-for-later-menu-item"]';

  type PropsType = InstanceType<typeof CartLineItems>["$props"];

  function mountItem(overrides: Partial<LineItemType> = {}, props: Partial<PropsType> = {}) {
    return createWrapper({ props: { items: [{ ...item, ...overrides }], ...props } });
  }

  beforeEach(() => {
    mocks.isAuthenticated.value = true;
  });

  it("is on", () => {
    expect(mountItem().getComponent({ name: "VcLineItems" }).props("mobileView")).toBe("compact");
  });

  it("saves the line for later from its menu", async () => {
    const wrapper = mountItem();

    await wrapper.get(MENU_ITEM).trigger("click");

    expect(wrapper.emitted("saveForLater")).toEqual([[["line-1"]]]);
  });

  it("disables Save for later with the list", () => {
    expect(mountItem({}, { disabled: true }).get(MENU_ITEM).attributes("disabled")).toBeDefined();
  });

  it.each([
    { title: "offers a signed-in buyer", isAuthenticated: true, count: 1 },
    { title: "does not offer a guest", isAuthenticated: false, count: 0 },
  ])("$title Save for later in the menu, under the image and under the name", ({ isAuthenticated, count }) => {
    mocks.isAuthenticated.value = isAuthenticated;

    const wrapper = createWrapper({ props: { items: [item] }, global: { stubs: { CartItemActions: false } } });
    const places = [
      MENU_ITEM,
      '[data-test-id="cart-item-actions-after-image"] [data-test-id="save-for-later-button"]',
      '[data-test-id="cart-item-actions-after-title"] [data-test-id="save-for-later-button"]',
    ];

    expect(places.map((place) => wrapper.findAll(place).length)).toEqual([count, count, count]);
  });

  it("offers no Save for later where the cart hides it", () => {
    expect(
      mountItem({}, { hideControls: ["save-for-later"] })
        .find(MENU_ITEM)
        .exists(),
    ).toBe(false);
  });

  it.each([
    [undefined, true],
    [["save-for-later"], false],
  ])("lets the wide list's actions save for later as the cart allows: hideControls %s", (hideControls, saveable) => {
    const actions = mountItem({}, { hideControls }).findAllComponents({ name: "CartItemActions" });

    expect(actions.map((action) => action.props("saveableForLater"))).toEqual([saveable, saveable]);
  });

  it("offers no Save for later for a deleted product", () => {
    const wrapper = mountItem({ product: undefined });
    const actions = wrapper.findAllComponents({ name: "CartItemActions" });

    expect(wrapper.find(MENU_ITEM).exists()).toBe(false);
    expect(actions.map((action) => action.props("saveableForLater"))).toEqual([false, false]);
  });

  it.each([
    [true, 1],
    [false, 0],
  ])("puts the stock in the status when isInStock is %s", (isInStock, count) => {
    const product = { ...item.product, availabilityData: { isInStock } } as LineItemType["product"];

    expect(mountItem({ product }).get('[data-test-id="status"]').findAll("in-stock-stub")).toHaveLength(count);
  });
});
