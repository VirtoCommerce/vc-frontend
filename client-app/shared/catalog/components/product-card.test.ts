import { enableAutoUnmount, mount, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { computed, defineComponent, h, ref } from "vue";
import { setGlobals } from "@/core/globals";
import { getItem, vTrackItem } from "@/core/plugins/dom-analytics/registry";
import { createI18n } from "@/i18n";
import { LOW_STOCK_THRESHOLD } from "@/shared/catalog/constants/product";
import { useExtensionRegistry } from "@/shared/common/composables/extensionRegistry/useExtensionRegistry";
import { uiKit } from "@/ui-kit";
import { VcProductActionsButton, VcProductVendor, VcProperty } from "@/ui-kit/components";
import { Logger } from "@/ui-kit/utilities/logger";
import enMessages from "../../../../locales/en.json";
import BadgesWrapper from "./badges-wrapper.vue";
import ProductCard from "./product-card.vue";
import ProductEyebrow from "./product-eyebrow.vue";
import PurchasedBeforeBadge from "./purchased-before-badge.vue";
import type { Product } from "@/core/api/graphql/types";
import type { VueWrapper } from "@vue/test-utils";
import ExtensionPointList from "@/shared/common/components/extension-point-list.vue";
import ExtensionPoint from "@/shared/common/components/extension-point.vue";

const catalogFilters = vi.hoisted(() => ({ inStock: false }));
const themeSettings = vi.hoisted(() => ({ vendor_enabled: false }));

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

vi.mock("@/core/composables/useThemeContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables/useThemeContext")>()),
  useThemeContext: () => ({ themeContext: computed(() => ({ settings: themeSettings })) }),
}));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ isEnabled: () => computed(() => false) }),
}));

vi.mock("@/shared/catalog/composables/useCatalogBasePath", () => ({
  useCatalogBasePath: () => computed(() => "/product"),
}));

vi.mock("@/shared/catalog/composables/useProducts", () => ({
  useProducts: () => ({
    products: ref([]),
    pagesCount: computed(() => 1),
    productsFilters: { value: catalogFilters },
    fetchingProducts: ref(false),
    fetchProducts: vi.fn(),
  }),
}));

vi.mock("@/shared/catalog/composables/useProductVariations", () => ({
  useProductVariations: () => ({
    variationsSearchParams: computed(() => ({ page: 1 })),
    updateSearchParams: vi.fn(),
  }),
}));

/**
 * `shallowMount` renders default slots only, but the variations panel lives in a named one, so the
 * card shell is replaced by a stub that renders both.
 */
const ProductCardShellStub = defineComponent({
  name: "VcProductCard",

  setup(_props, { slots }) {
    return () => h("div", [slots.default?.(), slots["expanded-content"]?.()]);
  },
});

function availability(purchasable: boolean) {
  return { isInStock: purchasable, isBuyable: purchasable };
}

/**
 * `siblings` is the length of the `variations` array; the product itself is counted on top of it.
 */
function createProduct(options: { siblings: number; purchasable?: boolean; purchasableSiblings?: number }): Product {
  const { siblings, purchasable = true, purchasableSiblings = siblings } = options;

  return {
    id: "product-id",
    code: "TEST-CODE",
    name: "Test product",
    slug: "test-product",
    hasVariations: true,
    isConfigurable: false,
    images: [],
    properties: [],
    price: { actual: { amount: 10 }, list: { amount: 10 } },
    availabilityData: availability(purchasable),
    variations: Array.from({ length: siblings }, (_, index) => ({
      availabilityData: availability(index < purchasableSiblings),
    })),
  } as unknown as Product;
}

function mountCard(options: Parameters<typeof createProduct>[0]) {
  const i18n = createI18n("en", "USD");
  i18n.global.setLocaleMessage("en", enMessages);

  return shallowMount(ProductCard, {
    props: { product: createProduct(options), viewMode: "list" as const },
    global: {
      plugins: [i18n, uiKit],
      directives: { trackItem: vTrackItem },
      mocks: {
        $cfg: {},
        $canRenderExtensionPoint: () => false,
      },
      stubs: { VcProductCard: ProductCardShellStub, ExtensionPoint: true, ExtensionPointList: true },
      renderStubDefaultSlot: true,
    },
  });
}

/** Both the expandable button and the link-only one, which carry the same label. */
function buttonLabels(wrapper: VueWrapper): string[] {
  return wrapper
    .findAllComponents({ name: "VcProductButton" })
    .filter(
      (button) =>
        button.classes("product-card__variations-button") || button.classes("product-card__variations-link-button"),
    )
    .map((button) => button.props("buttonText") as string);
}

function panelHeading(wrapper: VueWrapper): string {
  return wrapper.get(".product-card__variants-title").text();
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  catalogFilters.inStock = false;
  themeSettings.vendor_enabled = false;
});

describe("product card variations button label", () => {
  it("renders a singular label for a product with no sibling variations", () => {
    expect(buttonLabels(mountCard({ siblings: 0 }))).toEqual(["1 variation", "1 variation"]);
  });

  it("renders a plural label for a product with sibling variations", () => {
    expect(buttonLabels(mountCard({ siblings: 2 }))).toEqual(["3 variations", "3 variations"]);
  });

  it("agrees with the expanded panel heading on the count word", () => {
    const wrapper = mountCard({ siblings: 0 });

    expect(buttonLabels(wrapper)).toEqual(["1 variation", "1 variation"]);
    expect(panelHeading(wrapper)).toBe("1 available variation");
  });
});

describe("product card variations button label with the in-stock filter on", () => {
  beforeEach(() => {
    catalogFilters.inStock = true;
  });

  it("counts only entries a shopper can buy", () => {
    const wrapper = mountCard({ siblings: 3, purchasable: true, purchasableSiblings: 1 });

    expect(buttonLabels(wrapper)).toEqual(["2 variations", "2 variations"]);
  });

  it("agrees with the expanded panel heading when nothing is purchasable", () => {
    const wrapper = mountCard({ siblings: 2, purchasable: false, purchasableSiblings: 0 });

    expect(buttonLabels(wrapper)).toEqual(["No variations", "No variations"]);
    expect(panelHeading(wrapper)).toBe("No available variations");
  });
});

describe("product card analytics roles", () => {
  it("binds the product to the card and marks its links", () => {
    const wrapper = mountCard({ siblings: 0 });

    expect(wrapper.attributes("data-vc-track")).toBe("product-card");
    expect(getItem(wrapper.element)).toBe(wrapper.props("product"));
    expect(wrapper.findAll("[data-vc-track='product-link']").length).toBeGreaterThan(0);
  });
});

describe("product card actions", () => {
  const ProductAction = defineComponent({
    name: "ProductAction",
    props: { product: { type: Object, required: true } },
    template: "<button type='button'>compare</button>",
  });

  /** The action row sits in the actions slot, which the variations shell does not render. */
  const ProductCardMediaStub = defineComponent({
    name: "VcProductCard",

    setup(_props, { slots }) {
      return () => h("div", [slots.media?.(), slots.actions?.(), slots.default?.()]);
    },
  });

  function mountCardActions(product: Product) {
    const i18n = createI18n("en", "USD");
    i18n.global.setLocaleMessage("en", enMessages);

    return shallowMount(ProductCard, {
      props: { product },
      global: {
        plugins: [i18n, uiKit],
        directives: { trackItem: vTrackItem },
        components: { ExtensionPoint, ExtensionPointList },
        mocks: {
          $cfg: {},
          $canRenderExtensionPoint: () => false,
        },
        stubs: { VcProductCard: ProductCardMediaStub, ExtensionPoint: false, ExtensionPointList: false },
        renderStubDefaultSlot: true,
      },
    });
  }

  afterEach(() => {
    useExtensionRegistry().unregister("productActions", "compare");
  });

  it("renders a registered action right after Add to list, with the card's product", () => {
    useExtensionRegistry().register("productActions", "compare", { component: ProductAction });
    const product = createProduct({ siblings: 0 });

    const wrapper = mountCardActions(product);
    const action = wrapper.getComponent(ProductAction);

    expect(action.props("product")).toEqual(product);
    expect(wrapper.getComponent({ name: "AddToList" }).element.nextElementSibling).toBe(action.element);
  });

  it("shows an action only on the cards whose product its condition accepts", () => {
    useExtensionRegistry().register("productActions", "compare", {
      component: ProductAction,
      condition: (product) => !product.hasVariations,
    });
    const plainProduct = { ...createProduct({ siblings: 0 }), hasVariations: false };

    expect(mountCardActions(plainProduct).findComponent(ProductAction).exists()).toBe(true);
    expect(
      mountCardActions(createProduct({ siblings: 0 }))
        .findComponent(ProductAction)
        .exists(),
    ).toBe(false);
  });
});

describe("product card structure", () => {
  /** Renders the eyebrow, default and status slots; each named one in a box named after it. */
  const ProductCardSlotsStub = defineComponent({
    name: "VcProductCard",

    setup(_props, { slots }) {
      return () =>
        h("div", [
          slots.media?.(),
          slots.eyebrow ? h("div", { "data-slot": "eyebrow" }, slots.eyebrow()) : null,
          slots.default?.(),
          slots.status ? h("div", { "data-slot": "status" }, slots.status()) : null,
        ]);
    },
  });

  function property(name: string, value: string) {
    return { name, label: name, value, propertyType: "PRODUCT", propertyValueType: "SHORT_TEXT", hidden: false };
  }

  function createSimpleProduct(overrides: Partial<Product> = {}): Product {
    return {
      ...createProduct({ siblings: 0 }),
      hasVariations: false,
      isConfigurable: false,
      availabilityData: { isInStock: true, isBuyable: true, isAvailable: true, availableQuantity: 500 },
      ...overrides,
    } as Product;
  }

  function mountStructure(product: Product, viewMode: "grid" | "list" = "grid", stubs: Record<string, boolean> = {}) {
    const i18n = createI18n("en", "USD");
    i18n.global.setLocaleMessage("en", enMessages);
    setGlobals({ i18n });

    return shallowMount(ProductCard, {
      props: { product, viewMode },
      global: {
        plugins: [i18n, uiKit],
        directives: { trackItem: vTrackItem },
        mocks: {
          $cfg: themeSettings,
          $canRenderExtensionPoint: () => false,
        },
        stubs: {
          VcProductCard: ProductCardSlotsStub,
          ProductEyebrow: false,
          ProductOptionsBadge: false,
          ProductStock: false,
          InStock: false,
          VcBadge: false,
          VcChip: false,
          ExtensionPoint: true,
          ExtensionPointList: true,
          ...stubs,
        },
        renderStubDefaultSlot: true,
      },
    });
  }

  function maker(wrapper: VueWrapper): string | undefined {
    const element = wrapper.find("[data-slot='eyebrow'] [data-test-id='product-eyebrow-maker']");

    return element.exists() ? element.text() : undefined;
  }

  function hasLineAboveTitle(wrapper: VueWrapper): boolean {
    return wrapper.find("[data-slot='eyebrow']").exists();
  }

  function propertyLabels(wrapper: VueWrapper): string[] {
    return wrapper.findAllComponents({ name: "VcProperty" }).map((item) => item.props("label") as string);
  }

  describe("maker line", () => {
    const product = createSimpleProduct({
      brandName: "Acme",
      vendor: { id: "vendor-id", name: "Vendor Ltd" },
    });

    it("names the brand when the store does not show vendors", () => {
      expect(maker(mountStructure(product))).toBe("Acme");
    });

    it("names the vendor when the store shows vendors", () => {
      themeSettings.vendor_enabled = true;

      expect(maker(mountStructure(product))).toBe("Vendor Ltd");
    });

    it("names the maker in the list row too", () => {
      expect(maker(mountStructure(product, "list"))).toBe("Acme");
    });

    it("no longer repeats the vendor under the product name", () => {
      themeSettings.vendor_enabled = true;

      expect(mountStructure(product).findComponent(VcProductVendor).exists()).toBe(false);
    });

    it("keeps its place in the grid when there is no maker to name, and leaves the list row without it", () => {
      const nameless = createSimpleProduct({ brandName: undefined });

      expect(hasLineAboveTitle(mountStructure(nameless, "grid"))).toBe(true);
      expect(hasLineAboveTitle(mountStructure(nameless, "list"))).toBe(false);
    });

    it("is there in the list row for a badge alone", () => {
      const nameless = { brandName: undefined };

      expect(hasLineAboveTitle(mountStructure(createSimpleProduct({ ...nameless, hasVariations: true }), "list"))).toBe(
        true,
      );
      expect(
        hasLineAboveTitle(mountStructure(createSimpleProduct({ ...nameless, isConfigurable: true }), "list")),
      ).toBe(true);
    });

    it("leaves the list row without the line for a bought-before mark alone, as the photo carries it", () => {
      const purchased = createSimpleProduct({ brandName: undefined, isPurchased: true });

      expect(hasLineAboveTitle(mountStructure(purchased, "list"))).toBe(false);
    });

    it("leaves the bought-before mark to the photo", () => {
      const eyebrow = mountStructure(createSimpleProduct({ isPurchased: true })).getComponent(ProductEyebrow);

      expect(eyebrow.findComponent(PurchasedBeforeBadge).exists()).toBe(false);
    });
  });

  describe("properties", () => {
    it("shows two properties", () => {
      const product = createSimpleProduct({
        properties: [property("Color", "Red"), property("Size", "M"), property("Material", "Wool")],
      } as Partial<Product>);

      expect(propertyLabels(mountStructure(product))).toEqual(["Color", "Size"]);
    });

    const brandedProduct = createSimpleProduct({
      brandName: "Acme",
      vendor: { id: "vendor-id", name: "Vendor Ltd" },
      properties: [property("BRAND", "Acme"), property("Color", "Red"), property("Size", "M")],
    } as Partial<Product>);

    it("do not repeat the brand the maker line names, whatever the case of its property name or the brand catalog", () => {
      expect(propertyLabels(mountStructure(brandedProduct))).toEqual(["Color", "Size"]);
    });

    it("keep the brand when the maker line names the vendor", () => {
      themeSettings.vendor_enabled = true;

      expect(propertyLabels(mountStructure(brandedProduct))).toEqual(["BRAND", "Color"]);
    });

    it("keep the brand property when the product names no brand for the maker line", () => {
      const unbranded = { ...brandedProduct, brandName: undefined } as Product;

      expect(propertyLabels(mountStructure(unbranded))).toEqual(["BRAND", "Color"]);
    });

    it("are marked as grouped, which a property outside a group is not", () => {
      const GROUPED_MODIFIER = "vc-property--grouped";
      const product = createSimpleProduct({
        properties: [property("Color", "Red"), property("Size", "M")],
      } as Partial<Product>);
      const properties = mountStructure(product, "grid", { VcProductProperties: false, VcProperty: false }).findAll(
        ".vc-property",
      );

      expect(properties).toHaveLength(2);
      expect(properties.every((item) => item.classes(GROUPED_MODIFIER))).toBe(true);
      expect(shallowMount(VcProperty, { props: { label: "Color" } }).classes(GROUPED_MODIFIER)).toBe(false);
    });
  });

  it("lets the photo's badges wrap in the list row only", () => {
    function photoBadgesClasses(viewMode: "grid" | "list"): string[] {
      return mountStructure(createSimpleProduct(), viewMode, { BadgesWrapper: false })
        .getComponent(BadgesWrapper)
        .classes();
    }

    expect(photoBadgesClasses("list")).toContain("badges-wrapper--mobile-view--compact");
    expect(photoBadgesClasses("grid")).not.toContain("badges-wrapper--mobile-view--compact");
  });

  describe("options badge", () => {
    function badgeText(wrapper: VueWrapper): string | undefined {
      const badge = wrapper.findComponent({ name: "VcBadge" });

      return badge.exists() ? badge.text() : undefined;
    }

    it("says Variants for a product with variations", () => {
      expect(badgeText(mountStructure(createSimpleProduct({ hasVariations: true })))).toBe("Variants");
    });

    it("says Configurable for a configurable product", () => {
      expect(badgeText(mountStructure(createSimpleProduct({ isConfigurable: true })))).toBe("Configurable");
    });

    it("says Configurable, in the info colour, for a configurable product that has variations too", () => {
      const badge = mountStructure(createSimpleProduct({ hasVariations: true, isConfigurable: true })).getComponent({
        name: "VcBadge",
      });

      expect(badge.text()).toBe("Configurable");
      expect(badge.props("color")).toBe("info");
    });

    it("is not there for a product bought as it is", () => {
      expect(badgeText(mountStructure(createSimpleProduct()))).toBeUndefined();
    });
  });

  it("hides the photo's carousel dots from lg up", () => {
    const image = mountStructure(createSimpleProduct()).getComponent({ name: "VcProductImage" });

    expect(image.props("hidePaginationFrom")).toBe("lg");
  });

  describe("stock", () => {
    function stockChip(wrapper: VueWrapper) {
      return wrapper.getComponent({ name: "InStock" }).getComponent({ name: "VcChip" });
    }

    function productWithStock(availableQuantity: number) {
      return createSimpleProduct({
        availabilityData: { isInStock: true, isBuyable: true, isAvailable: true, availableQuantity },
      } as Partial<Product>);
    }

    it("reads Low stock: N as a warning at the threshold and below", () => {
      for (const viewMode of ["grid", "list"] as const) {
        for (const quantity of [6, LOW_STOCK_THRESHOLD]) {
          const chip = stockChip(mountStructure(productWithStock(quantity), viewMode));

          expect(chip.text()).toBe(`Low stock: ${quantity}`);
          expect(chip.props("color")).toBe("warning");
          expect(chip.attributes("title")).toBeUndefined();
        }
      }
    });

    it("reads In stock: N above the threshold in the list", () => {
      for (const quantity of [LOW_STOCK_THRESHOLD + 1, 500]) {
        const chip = stockChip(mountStructure(productWithStock(quantity), "list"));

        expect(chip.text()).toBe(`In stock: ${quantity}`);
        expect(chip.props("color")).toBe("success");
        expect(chip.attributes("title")).toBeUndefined();
      }
    });

    it("reads the bare count above the threshold in the grid, titled In stock: N", () => {
      for (const quantity of [LOW_STOCK_THRESHOLD + 1, 500]) {
        const chip = stockChip(mountStructure(productWithStock(quantity), "grid"));

        expect(chip.get(".in-stock__count [aria-hidden='true']").text()).toBe(String(quantity));
        expect(chip.props("color")).toBe("success");
        expect(chip.attributes("title")).toBe(`In stock: ${quantity}`);
      }
    });

    it("is a cell of its own in the list, for a product with variations too", () => {
      const product = createSimpleProduct({ hasVariations: true });
      const cell = mountStructure(product, "list").get("[data-slot='status']");

      expect(cell.findComponent({ name: "InStock" }).exists()).toBe(true);
    });

    it("stays with the add-to-cart block in the grid", () => {
      const wrapper = mountStructure(createSimpleProduct(), "grid");

      expect(wrapper.find("[data-slot='status']").exists()).toBe(false);
      expect(wrapper.getComponent({ name: "AddToCartSimple" }).findComponent({ name: "InStock" }).exists()).toBe(true);
    });

    it("leaves the add-to-cart block of a list row without a second stock chip", () => {
      const wrapper = mountStructure(createSimpleProduct(), "list");

      expect(wrapper.findAllComponents({ name: "InStock" })).toHaveLength(1);
      expect(wrapper.getComponent({ name: "AddToCartSimple" }).findComponent({ name: "InStock" }).exists()).toBe(false);
    });

    it("counts a product in the cart, but not a configurable one", () => {
      const cell = (product: Product) => mountStructure(product, "list").get("[data-slot='status']");

      expect(cell(createSimpleProduct()).findComponent({ name: "CountInCart" }).exists()).toBe(true);
      expect(
        cell(createSimpleProduct({ isConfigurable: true }))
          .findComponent({ name: "CountInCart" })
          .exists(),
      ).toBe(false);
    });
  });

  describe("⋮ menu of the list row", () => {
    const CompareAction = defineComponent({
      name: "CompareAction",
      components: { VcProductActionsButton },
      props: { product: { type: Object, required: true } },
      template: "<VcProductActionsButton aria-label='Compare' data-test-id='compare-button' />",
    });

    afterEach(() => {
      useExtensionRegistry().unregister("productActions", "compare");
    });

    // Not shallowMount(): VcPopover updates endlessly inside its stubs.
    function mountWithMenu(viewMode: "grid" | "list") {
      const i18n = createI18n("en", "USD");
      i18n.global.setLocaleMessage("en", enMessages);
      setGlobals({ i18n });

      return mount(ProductCard, {
        props: { product: createSimpleProduct(), viewMode },
        attachTo: document.body,
        global: {
          plugins: [i18n, uiKit],
          directives: { trackItem: vTrackItem },
          components: { ExtensionPoint, ExtensionPointList },
          mocks: { $cfg: themeSettings, $canRenderExtensionPoint: () => false },
          stubs: {
            RouterLink: true,
            VcIcon: true,
            VcProductImage: true,
            VcProductTitle: true,
            VcProductPrice: true,
            ProductEyebrow: true,
            ProductStock: true,
            AddToCartSimple: true,
          },
        },
      });
    }

    // Not nextTick(): Vue drops an event that comes in the millisecond its listener was attached.
    async function flush(): Promise<void> {
      await new Promise((resolve) => setTimeout(resolve, 2));
    }

    async function openMenu(): Promise<HTMLElement> {
      const wrapper = mountWithMenu("list");
      await flush();
      wrapper.getComponent({ name: "VcActionMenu" }).get<HTMLElement>("[aria-haspopup]").element.click();
      await flush();

      return document.querySelector<HTMLElement>('[role="menu"]')!;
    }

    it("holds Add to list and a registered action", async () => {
      useExtensionRegistry().register("productActions", "compare", { component: CompareAction });

      const menu = await openMenu();

      expect(menu.querySelector('[data-test-id="add-to-list-button"] [role="menuitem"]')).not.toBeNull();
      expect(menu.querySelector('[data-test-id="compare-button"] [role="menuitem"]')).not.toBeNull();
    });

    it("leaves out an action whose condition refuses the product", async () => {
      useExtensionRegistry().register("productActions", "compare", {
        component: CompareAction,
        condition: (product) => !!product.hasVariations,
      });

      const menu = await openMenu();

      expect(menu.querySelector('[data-test-id="add-to-list-button"]')).not.toBeNull();
      expect(menu.querySelector('[data-test-id="compare-button"]')).toBeNull();
    });

    it("draws an action with its own button, and warns the developer that it is not a menu item", async () => {
      const warn = vi.spyOn(Logger, "warn").mockImplementation(() => {});
      onTestFinished(() => warn.mockRestore());
      useExtensionRegistry().register("productActions", "compare", {
        component: defineComponent({ template: "<button type='button' data-test-id='own-button'>Compare</button>" }),
      });

      const menu = await openMenu();

      expect(menu.querySelector('[data-test-id="own-button"]')).not.toBeNull();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("is not a menu item"));
    });

    it("is not in the grid", () => {
      expect(mountWithMenu("grid").findComponent({ name: "VcActionMenu" }).exists()).toBe(false);
    });
  });

  describe("focus order", () => {
    function mountOrder(viewMode: "grid" | "list") {
      return mountStructure(createSimpleProduct(), viewMode, { VcProductCard: false, VcProductActions: false });
    }

    function actions(wrapper: VueWrapper): Element {
      return wrapper.get(".vc-product-actions").element;
    }

    function isAfter(element: Element, other: Element): boolean {
      return !!(other.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
    }

    function isInMedia(wrapper: VueWrapper): boolean {
      return actions(wrapper).parentElement?.classList.contains("vc-product-card__media") ?? false;
    }

    it("reaches the quick actions of a list row after the title and the add-to-cart", () => {
      const wrapper = mountOrder("list");

      expect(isInMedia(wrapper)).toBe(false);
      expect(isAfter(actions(wrapper), wrapper.getComponent({ name: "VcProductTitle" }).element)).toBe(true);
      expect(isAfter(actions(wrapper), wrapper.getComponent({ name: "AddToCartSimple" }).element)).toBe(true);
    });

    it("keeps the quick actions on the photo in the grid, and moves them with the view mode", async () => {
      const wrapper = mountOrder("grid");

      expect(isInMedia(wrapper)).toBe(true);

      await wrapper.setProps({ viewMode: "list" });

      expect(isAfter(actions(wrapper), wrapper.getComponent({ name: "AddToCartSimple" }).element)).toBe(true);

      await wrapper.setProps({ viewMode: "grid" });

      expect(isInMedia(wrapper)).toBe(true);
    });
  });
});
