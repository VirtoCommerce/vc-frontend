import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { VcCheckbox } from "@/ui-kit/components/atoms";
import VcLineItem from "../line-item/vc-line-item.vue";
import VcLineItems from "./vc-line-items.vue";

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key, n: String }) }));

const items: VcLineItemType[] = [
  { id: "line-1", name: "Fanta Mango Soda 6x330ml" },
  { id: "line-2", name: "Coca-Cola Zero 6x330ml" },
];

const global = {
  components: { VcLineItem, VcCheckbox },
  stubs: {
    VcButton: true,
    VcImage: true,
    VcProperty: true,
    VcProductPrice: true,
    VcProductTitle: true,
    VcInputDetails: true,
    VcTooltip: true,
  },
  mocks: {
    $t: (key: string, params?: { name?: string }) => (params?.name ? `${key}:${params.name}` : key),
    $n: String,
  },
};

describe("VcLineItems selection checkboxes", () => {
  it("names the header checkbox as select-all and each row checkbox after its item", () => {
    const wrapper = mount(VcLineItems, { props: { items, selectable: true }, global });

    const checkboxes = wrapper.findAll("[data-test-id^='vc-line-item']").map((input) => ({
      ariaLabel: input.attributes("aria-label"),
      name: input.attributes("name"),
    }));

    expect(checkboxes).toEqual([
      { ariaLabel: "ui_kit.accessibility.select_all_items", name: undefined },
      { ariaLabel: "ui_kit.accessibility.select_item:Fanta Mango Soda 6x330ml", name: undefined },
      { ariaLabel: "ui_kit.accessibility.select_item:Coca-Cola Zero 6x330ml", name: undefined },
    ]);
  });
});

describe("VcLineItems eyebrow", () => {
  it("renders the eyebrow slot in each row with that row's item", () => {
    const wrapper = mount(VcLineItems, {
      props: { items },
      slots: { eyebrow: '<template #eyebrow="{ item }">{{ item.id }}</template>' },
      global,
    });

    expect(wrapper.findAll("[data-test-id='line-item-eyebrow']").map((eyebrow) => eyebrow.text())).toEqual([
      "line-1",
      "line-2",
    ]);
  });

  it("renders no eyebrow without the slot", () => {
    const wrapper = mount(VcLineItems, { props: { items }, global });

    expect(wrapper.find("[data-test-id='line-item-eyebrow']").exists()).toBe(false);
  });
});

describe("VcLineItems header", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("takes the control's width when a compact readonly list grows into a table, and keeps it", async () => {
    const observers = new Map<Element, () => void>();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly callback: () => void) {}
        observe(element: Element) {
          observers.set(element, this.callback);
        }
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    const clientWidth = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(0);
    const wrapper = mount(VcLineItems, {
      props: { items: [{ ...items[0], quantity: 2 }], mobileView: "compact", readonly: true },
      slots: { titles: '<i data-test-id="title" />', default: '<i data-test-id="control" />' },
      global: { ...global, stubs: { ...global.stubs, VcActionMenu: true } },
    });
    await nextTick();
    const slot = wrapper.get("[data-test-id='control']").element.parentElement!;
    const column = wrapper.get("[data-test-id='title']").element.parentElement!;

    async function resizeTo(width: number) {
      clientWidth.mockReturnValue(width);
      observers.get(slot)?.();
      await nextTick();
    }

    expect(column.style.width).toBe("");

    await resizeTo(128);
    expect(column.style.width).toBe("128px");

    await resizeTo(0);
    expect(column.style.width).toBe("128px");
  });
});

describe("VcLineItems default look", () => {
  const fullItem: VcLineItemType = {
    ...items[0],
    imageUrl: "image.png",
    properties: [{ name: "brand", label: "Brand", value: "Acme" }],
    listPrice: { amount: 10, formattedAmount: "$10" },
    extendedPrice: { amount: 20, formattedAmount: "$20" },
  };
  const rowSlots = Object.fromEntries(
    ["before-content", "default", "after-content", "after-image", "after-title", "eyebrow"].map((name) => [
      name,
      `<i>${name}</i>`,
    ]),
  );

  function getMarkup(readonly: boolean, props: Record<string, unknown>, slots = {}) {
    const wrapper = mount(VcLineItems, {
      props: { readonly, ...props },
      slots,
      global: { ...global, stubs: { ...global.stubs, VcCheckbox: true } },
    });

    return wrapper
      .getComponent(VcLineItem)
      .html()
      .split("\n")
      .filter((line) => !/^\s*<!--/.test(line))
      .join("\n");
  }

  it.each([false, true])("keeps the markup of a full row when readonly is %s", (readonly) => {
    const props = {
      items: [fullItem],
      removable: true,
      selectable: true,
      withImage: true,
      withProperties: true,
      withPrice: true,
      withTotal: true,
    };

    expect(getMarkup(readonly, props, rowSlots)).toMatchInlineSnapshot(`
      "<div class="vc-line-item vc-line-item--removable vc-line-item--selected">
        <div class="vc-line-item__before"><i>before-content</i></div>
        <div class="vc-line-item__main">
          <vc-checkbox-stub modelvalue="true" class="vc-line-item__checkbox" aria-label="ui_kit.accessibility.select_item:Fanta Mango Soda 6x330ml" test-id="vc-line-item-checkbox"></vc-checkbox-stub>
          <div class="vc-line-item__img-container">
            <vc-image-stub class="vc-line-item__img" src="image.png" alt="Fanta Mango Soda 6x330ml" size-suffix="sm" lazy=""></vc-image-stub>
            <div class="vc-line-item__img-actions"><i>after-image</i></div>
          </div>
          <div class="vc-line-item__content vc-line-item__content--with-image">
            <div class="vc-line-item__name-container">
              <div class="vc-line-item__eyebrow" data-test-id="line-item-eyebrow"><i>eyebrow</i></div>
              <vc-product-title-stub class="vc-line-item__name" title="Fanta Mango Soda 6x330ml" target="_blank"></vc-product-title-stub>
              <div class="vc-line-item__name-actions"><i>after-title</i></div>
            </div>
            <div class="vc-line-item__properties">
              <vc-property-stub label="Brand"></vc-property-stub>
              <vc-property-stub class="vc-line-item__property-price" label="ui_kit.labels.price_per_item" disabled="false"></vc-property-stub>
            </div>
            <div class="vc-line-item__price">
              <vc-product-price-stub listprice="[object Object]" actualprice="[object Object]" disabled="false" align="end"></vc-product-price-stub>
            </div>
            <div class="vc-line-item__mobile-row">
              <div class="vc-line-item__slot">
                <div><i>default</i></div>
              </div>
              <vc-product-price-stub class="vc-line-item__total" actualprice="[object Object]" align="end" disabled="false" truncate=""></vc-product-price-stub>
            </div>
            <vc-button-stub aria-label="ui_kit.buttons.remove_from_cart" class="vc-line-item__remove-button" color="neutral" size="sm" variant="ghost" icon="delete-thin" data-test-id="remove-item-button" disabled="false"></vc-button-stub>
          </div>
        </div>
        <div class="vc-line-item__after"><i>after-content</i></div>
      </div>"
    `);
  });

  it.each([false, true])("keeps the markup of a bare row when readonly is %s", (readonly) => {
    expect(getMarkup(readonly, { items: [items[0]] })).toMatchInlineSnapshot(`
      "<div class="vc-line-item">
        <div class="vc-line-item__before"></div>
        <div class="vc-line-item__main">
          <div class="vc-line-item__img-container">
            <vc-image-stub class="vc-line-item__img" alt="Fanta Mango Soda 6x330ml" size-suffix="sm" lazy=""></vc-image-stub>
            <div class="vc-line-item__img-actions"></div>
          </div>
          <div class="vc-line-item__content vc-line-item__content--with-image">
            <div class="vc-line-item__name-container">
              <vc-product-title-stub class="vc-line-item__name" title="Fanta Mango Soda 6x330ml" target="_blank"></vc-product-title-stub>
              <div class="vc-line-item__name-actions"></div>
            </div>
            <div class="vc-line-item__mobile-row">
              <div class="vc-line-item__slot"></div>
            </div>
          </div>
        </div>
        <div class="vc-line-item__after"></div>
      </div>"
    `);
  });
});

describe("VcLineItems compact", () => {
  const rowGlobal = {
    ...global,
    stubs: {
      ...global.stubs,
      VcActionMenu: { template: '<div data-test-id="menu"><slot /></div>' },
      VcMenuItem: true,
    },
  };

  function mountCompact(props = {}, slots = {}) {
    return mount(VcLineItems, {
      props: { items: items.map((item, index) => ({ ...item, quantity: index + 1 })), mobileView: "compact", ...props },
      slots,
      global: rowGlobal,
    });
  }

  it("marks the list, for the gap between its cards", () => {
    expect(mountCompact().classes()).toContain("vc-line-items--mobile-view--compact");
    expect(mountCompact({ mobileView: "default" }).classes()).toEqual(["vc-line-items"]);
  });

  it("hands each row its item's quantity", () => {
    const wrapper = mountCompact({ readonly: true }, { default: "<i>control</i>" });

    expect(wrapper.findAll("[data-test-id='line-item-unit-price']").map((quantity) => quantity.text())).toEqual([
      "ui_kit.labels.quantity_value",
      "ui_kit.labels.quantity_value",
    ]);
    expect(wrapper.findAllComponents(VcLineItem).map((row) => row.props("quantity"))).toEqual([1, 2]);
  });

  it("labels each row's total", () => {
    const wrapper = mountCompact({
      items: [{ ...items[0], extendedPrice: { amount: 20, formattedAmount: "$20" } }],
      withTotal: true,
    });

    expect(wrapper.get("[data-test-id='line-item-total-label']").text()).toBe("ui_kit.labels.total");
  });

  it("hands the menu and status slots each row's item", () => {
    const wrapper = mountCompact(
      {},
      {
        menu: '<template #menu="{ item }">menu {{ item.id }}</template>',
        status: '<template #status="{ item }">{{ item.id }}</template>',
      },
    );

    expect(wrapper.findAll("[data-test-id='line-item-status']").map((status) => status.text())).toEqual([
      "line-1",
      "line-2",
    ]);
    expect(wrapper.findAll("[data-test-id='menu']").map((menu) => menu.text())).toEqual(["menu line-1", "menu line-2"]);
  });

  it("gives its rows no menu or status slot when it has none", () => {
    const row = mountCompact().getComponent(VcLineItem);

    expect(Object.keys(row.vm.$slots)).not.toEqual(expect.arrayContaining(["menu"]));
    expect(Object.keys(row.vm.$slots)).not.toEqual(expect.arrayContaining(["status"]));
  });
});
