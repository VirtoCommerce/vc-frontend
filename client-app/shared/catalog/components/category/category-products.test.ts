import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { CATALOG_PAGINATION_MODES } from "@/shared/catalog/constants/catalog";
import CategoryProducts from "./category-products.vue";
import type { Product } from "@/core/api/graphql/types";
import type { Ref } from "vue";

const mocks = vi.hoisted(() => ({
  // What the listing's styles give its grid, as getComputedStyle reads it.
  columns: "",
  resize: undefined as (() => void) | undefined,
  scrollTop: undefined as Ref<number> | undefined,
  motion: {
    keys: undefined as (() => readonly string[]) | undefined,
    layout: undefined as (() => unknown) | undefined,
    // The layout the motion still draws, an old one fading out; by default the asked-for one.
    shown: undefined as string | undefined,
    setCard: undefined as ((key: string, card: unknown) => void) | undefined,
  },
}));

vi.mock("@vueuse/core", async (importOriginal) => {
  const { ref: vueRef } = await import("vue");
  mocks.scrollTop = vueRef(0);

  return {
    ...(await importOriginal<typeof import("@vueuse/core")>()),
    useResizeObserver: (_target: unknown, callback: () => void) => {
      mocks.resize = callback;
    },
    useWindowScroll: () => ({ y: mocks.scrollTop }),
  };
});

vi.mock("@/core/composables", async () => {
  const { ref: vueRef } = await import("vue");

  return { useBrowserTarget: () => ({ browserTarget: vueRef("_self") }) };
});

vi.mock("@/shared/catalog/composables/useCardsMotion", async () => {
  const { computed } = await import("vue");

  return {
    useCardsMotion: (keys: () => readonly string[], layout: () => unknown) => {
      mocks.motion.keys = keys;
      mocks.motion.layout = layout;
      mocks.motion.setCard = vi.fn();

      return { setCard: mocks.motion.setCard, layout: computed(() => mocks.motion.shown ?? layout()) };
    },
  };
});

vi.mock("@/shared/catalog/components", async () => {
  const { defineComponent: define, h: render } = await import("vue");

  return {
    ProductCard: define({
      name: "ProductCard",
      props: ["product", "lazy", "viewMode", "loading", "browserTarget", "cardType"],
      setup: (props) => () =>
        render("article", { "data-testid": "card", "data-id": props.product.id, "data-lazy": String(props.lazy) }),
    }),
    ProductSkeletonGrid: define({ setup: () => () => render("div", { "data-testid": "skeleton-grid" }) }),
    ProductSkeletonList: define({ setup: () => () => render("div", { "data-testid": "skeleton-list" }) }),
  };
});

// The list root, in either view.
const LIST_SELECTOR = '[data-test-id="products-grid-view"], [data-test-id="products-list-view"]';

const PRODUCTS = Array.from({ length: 8 }, (_, index) => ({ id: `product-${index}` }) as Product);

type PropsType = Partial<InstanceType<typeof CategoryProducts>["$props"]>;

function mountProducts(props: PropsType = {}) {
  const wrapper = mount(CategoryProducts, {
    props: {
      products: PRODUCTS,
      fetchingProducts: false,
      fetchingMoreProducts: false,
      hasActiveFilters: false,
      pagesCount: 1,
      pageHistory: [1],
      pageNumber: 1,
      savedViewMode: "grid",
      ...props,
    },
    global: {
      stubs: { VcButton: true, VcEmptyView: true, VcInfinityScrollLoader: true, VcScrollTopButton: true },
      mocks: { $t: (key: string) => key },
    },
  });

  return { wrapper };
}

function cards(wrapper: ReturnType<typeof mountProducts>["wrapper"]) {
  return wrapper.findAll('[data-testid="card"]');
}

// The grid loads the photos of its first two rows at once: twice the column count it read from its styles.
function eagerCardsCount(wrapper: ReturnType<typeof mountProducts>["wrapper"]) {
  return cards(wrapper).filter((card) => card.attributes("data-lazy") === "false").length;
}

enableAutoUnmount(afterEach);

// jsdom has no media queries: the list's lazy count and the scroll-to-top button ask the window's width.
function stubWindowWidth(isPhone: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: isPhone && query.startsWith("(max-width"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

beforeEach(() => {
  mocks.columns = "";
  mocks.scrollTop!.value = 0;
  mocks.motion.shown = undefined;
  stubWindowWidth(false);
  vi.stubGlobal("getComputedStyle", (el: Element) => ({
    getPropertyValue: (name: string) =>
      el.matches(LIST_SELECTOR) && name === "--category-products-columns" ? mocks.columns : "",
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CategoryProducts", () => {
  describe("while products load", () => {
    it("keeps the cards a new query replaces and marks the list busy", () => {
      const { wrapper } = mountProducts({ fetchingProducts: true });

      expect(cards(wrapper)).toHaveLength(PRODUCTS.length);
      expect(wrapper.find('[data-testid="skeleton-grid"]').exists()).toBe(false);
      expect(wrapper.get('[data-test-id="products-grid-view"]').attributes("aria-busy")).toBe("true");
    });

    it("stands skeletons in for cards while there are none yet", () => {
      const { wrapper } = mountProducts({ products: [], fetchingProducts: true, itemsPerPage: 4 });

      expect(wrapper.findAll('[data-testid="skeleton-grid"]')).toHaveLength(4);
      expect(cards(wrapper)).toHaveLength(0);
    });

    it("lets a list that is not loading be read", () => {
      const { wrapper } = mountProducts();

      expect(wrapper.get('[data-test-id="products-grid-view"]').attributes("aria-busy")).toBe("false");
    });

    // The kept cards and page count answer the old query: a page of the new one would be added to them.
    it.each([
      { fetchingProducts: true, isDisabled: true },
      { fetchingProducts: false, isDisabled: false },
    ])("loading $fetchingProducts: page buttons disabled $isDisabled", ({ fetchingProducts, isDisabled }) => {
      const { wrapper } = mountProducts({
        fetchingProducts,
        mode: CATALOG_PAGINATION_MODES.loadMore,
        pagesCount: 3,
        pageHistory: [2],
        pageNumber: 2,
      });
      const buttons = wrapper.findAllComponents({ name: "VcButton" });

      expect(buttons).toHaveLength(2);
      expect(buttons.map((button) => button.attributes("disabled"))).toEqual([String(isDisabled), String(isDisabled)]);
    });
  });

  describe("list heading", () => {
    it("heads the list view's columns for the eye only", () => {
      const { wrapper } = mountProducts({ savedViewMode: "list" });
      const head = wrapper.get('[data-test-id="products-list-head"]');

      expect(head.attributes("aria-hidden")).toBe("true");
      expect(head.findAll('[data-test-id="products-list-head-label"]').map((label) => label.text())).toEqual([
        "common.labels.product",
        "shared.catalog.product_list.availability",
        "shared.catalog.product_list.unit_price",
        "common.buttons.add_to_cart",
      ]);
    });

    it("leaves the grid view without one", () => {
      const { wrapper } = mountProducts();

      expect(wrapper.find('[data-test-id="products-list-head"]').exists()).toBe(false);
    });
  });

  describe("grid columns", () => {
    it("reads the new count when the listing's width changes", async () => {
      mocks.columns = "3";
      const { wrapper } = mountProducts();

      mocks.columns = "2";
      mocks.resize!();
      await nextTick();

      expect(eagerCardsCount(wrapper)).toBe(4);
    });

    it("reads the count again when the view or the column settings change", async () => {
      mocks.columns = "1";
      const { wrapper } = mountProducts({ savedViewMode: "list", columnsAmountTablet: "3" });

      mocks.columns = "3";
      await wrapper.setProps({ savedViewMode: "grid" });
      await nextTick();
      expect(eagerCardsCount(wrapper)).toBe(6);

      mocks.columns = "2";
      await wrapper.setProps({ columnsAmountTablet: "2" });
      await nextTick();
      expect(eagerCardsCount(wrapper)).toBe(4);
    });

    it("keeps the last count while the styles give none", async () => {
      mocks.columns = "3";
      const { wrapper } = mountProducts();

      mocks.columns = "";
      mocks.resize!();
      await nextTick();

      expect(eagerCardsCount(wrapper)).toBe(6);
    });

    it("loads the photos of the grid's first two rows at once and the rest as they near the screen", async () => {
      mocks.columns = "3";

      const { wrapper } = mountProducts();
      await nextTick();

      expect(cards(wrapper).map((card) => card.attributes("data-lazy"))).toEqual([
        "false",
        "false",
        "false",
        "false",
        "false",
        "false",
        "true",
        "true",
      ]);
    });
  });

  describe("motion", () => {
    it("moves the cards by their products and the view they are laid out in", () => {
      const { wrapper } = mountProducts({ savedViewMode: "list" });

      expect(mocks.motion.keys!()).toEqual(PRODUCTS.map(({ id }) => id));
      expect(mocks.motion.layout!()).toBe("list");
      expect(mocks.motion.setCard).toHaveBeenCalledWith("product-0", expect.anything());
      expect(cards(wrapper)).toHaveLength(PRODUCTS.length);
    });

    it("draws the cards in the view the motion shows while the old one fades out", () => {
      mocks.motion.shown = "grid";
      const { wrapper } = mountProducts({ savedViewMode: "list" });

      expect(wrapper.find('[data-test-id="products-grid-view"]').exists()).toBe(true);
      expect(wrapper.find('[data-test-id="products-list-head"]').exists()).toBe(false);
    });
  });

  describe("scroll-to-top button", () => {
    it.each([
      { isPhone: true, scrollTop: 401, isShown: true },
      { isPhone: true, scrollTop: 400, isShown: false },
      { isPhone: false, scrollTop: 2000, isShown: false },
    ])("phone $isPhone, scrolled by $scrollTop: shown $isShown", async ({ isPhone, scrollTop, isShown }) => {
      stubWindowWidth(isPhone);
      const { wrapper } = mountProducts();

      mocks.scrollTop!.value = scrollTop;
      await nextTick();

      expect(wrapper.findComponent({ name: "VcScrollTopButton" }).exists()).toBe(isShown);
    });

    it("leaves the listing unrendered while the page scrolls on past the offset", async () => {
      stubWindowWidth(true);
      const { wrapper } = mountProducts();
      mocks.scrollTop!.value = 500;
      await nextTick();
      vi.mocked(mocks.motion.setCard!).mockClear();

      mocks.scrollTop!.value = 900;
      await nextTick();

      // Each render of the listing sets its cards' refs again.
      expect(mocks.motion.setCard).not.toHaveBeenCalled();
      expect(wrapper.findComponent({ name: "VcScrollTopButton" }).exists()).toBe(true);
    });
  });
});
