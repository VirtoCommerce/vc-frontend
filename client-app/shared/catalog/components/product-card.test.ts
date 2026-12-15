import { shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h, ref } from "vue";
import { setGlobals } from "@/core/globals";
import { getItem, vTrackItem } from "@/core/plugins/dom-analytics/registry";
import { createI18n } from "@/i18n";
import { useExtensionRegistry } from "@/shared/common/composables/extensionRegistry/useExtensionRegistry";
import { uiKit } from "@/ui-kit";
import { VcProductVendor } from "@/ui-kit/components";
import enMessages from "../../../../locales/en.json";
import ProductCard from "./product-card.vue";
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

  /** The action row sits in the media slot, which the variations shell does not render. */
  const ProductCardMediaStub = defineComponent({
    name: "VcProductCard",

    setup(_props, { slots }) {
      return () => h("div", [slots.media?.(), slots.default?.()]);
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
  /** Renders every slot the card fills, each in a box named after it. */
  const ProductCardSlotsStub = defineComponent({
    name: "VcProductCard",

    setup(_props, { slots }) {
      return () =>
        h("div", [
          slots.maker ? h("div", { "data-slot": "maker" }, slots.maker()) : null,
          slots.default?.(),
          slots.stock ? h("div", { "data-slot": "stock" }, slots.stock()) : null,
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

  function mountStructure(product: Product, viewMode: "grid" | "list" = "grid") {
    const i18n = createI18n("en", "USD");
    i18n.global.setLocaleMessage("en", enMessages);
    setGlobals({ i18n });

    return shallowMount(ProductCard, {
      props: { product, viewMode },
      global: {
        plugins: [i18n, uiKit],
        directives: { trackItem: vTrackItem },
        mocks: {
          $cfg: {},
          $canRenderExtensionPoint: () => false,
        },
        stubs: {
          VcProductCard: ProductCardSlotsStub,
          ProductOptionsBadge: false,
          InStock: false,
          VcBadge: false,
          VcChip: false,
          ExtensionPoint: true,
          ExtensionPointList: true,
        },
        renderStubDefaultSlot: true,
      },
    });
  }

  function maker(wrapper: VueWrapper): string | undefined {
    const element = wrapper.find(".product-card__maker");

    return element.exists() ? element.text() : undefined;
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

    it("stands above the product name", () => {
      const wrapper = mountStructure(product);
      const makerLine = wrapper.get("[data-slot='maker']").element;
      const title = wrapper.getComponent({ name: "VcProductTitle" }).element;

      expect(makerLine.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("no longer repeats the vendor under the product name", () => {
      themeSettings.vendor_enabled = true;

      expect(mountStructure(product).findComponent(VcProductVendor).exists()).toBe(false);
    });

    it("keeps its place in the grid when there is no maker to name, and leaves the list row without it", () => {
      const nameless = createSimpleProduct({ brandName: undefined });

      expect(mountStructure(nameless, "grid").find("[data-slot='maker']").exists()).toBe(true);
      expect(mountStructure(nameless, "list").find("[data-slot='maker']").exists()).toBe(false);
    });
  });

  describe("properties", () => {
    it("shows two properties", () => {
      const product = createSimpleProduct({
        properties: [property("Color", "Red"), property("Size", "M"), property("Material", "Wool")],
      } as Partial<Product>);

      expect(propertyLabels(mountStructure(product))).toEqual(["Color", "Size"]);
    });

    it("does not repeat the brand among them, whatever the case of its property name", () => {
      const product = createSimpleProduct({
        brandName: "Acme",
        brand: { id: "brand-id", permalink: "acme", brandPropertyName: "Brand" },
        properties: [property("BRAND", "Acme"), property("Color", "Red"), property("Size", "M")],
      } as Partial<Product>);

      expect(propertyLabels(mountStructure(product))).toEqual(["Color", "Size"]);
    });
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

    it("is not there for a product bought as it is", () => {
      expect(badgeText(mountStructure(createSimpleProduct()))).toBeUndefined();
    });
  });

  describe("stock", () => {
    function stockChip(wrapper: VueWrapper) {
      return wrapper.getComponent({ name: "InStock" }).getComponent({ name: "VcChip" });
    }

    it("reads Low stock: N as a warning when the stock is low", () => {
      const product = createSimpleProduct({
        availabilityData: { isInStock: true, isBuyable: true, isAvailable: true, availableQuantity: 6 },
      } as Partial<Product>);

      for (const viewMode of ["grid", "list"] as const) {
        const chip = stockChip(mountStructure(product, viewMode));

        expect(chip.text()).toBe("Low stock: 6");
        expect(chip.props("color")).toBe("warning");
      }
    });

    it("reads the count as before when the stock is not low", () => {
      const chip = stockChip(mountStructure(createSimpleProduct(), "list"));

      expect(chip.text()).toBe("500");
      expect(chip.props("color")).toBe("success");
    });

    it("is a cell of its own in the list, for a product with variations too", () => {
      const product = createSimpleProduct({ hasVariations: true });
      const cell = mountStructure(product, "list").get("[data-slot='stock']");

      expect(cell.findComponent({ name: "InStock" }).exists()).toBe(true);
    });

    it("stays with the add-to-cart block in the grid", () => {
      const wrapper = mountStructure(createSimpleProduct(), "grid");

      expect(wrapper.find("[data-slot='stock']").exists()).toBe(false);
      expect(wrapper.getComponent({ name: "AddToCartSimple" }).findComponent({ name: "InStock" }).exists()).toBe(true);
    });
  });
});
