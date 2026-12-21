import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";
import { setGlobals } from "@/core/globals";
import { useProductMaker } from "./useProductMaker";
import type { MakerProductType } from "./useProductMaker";
import type { Product, Property } from "@/core/api/graphql/types";
import type { I18n } from "@/i18n";

const themeSettings = vi.hoisted(() => ({ vendor_enabled: false }));

vi.mock("@/core/composables/useThemeContext", () => ({
  useThemeContext: () => ({ themeContext: computed(() => ({ settings: themeSettings })) }),
}));

const product: MakerProductType = { brandName: "Acme", vendor: { id: "vendor-1", name: "Vendor Ltd" } };

describe("useProductMaker", () => {
  beforeEach(() => {
    themeSettings.vendor_enabled = false;
  });

  describe("getMaker", () => {
    it("names the brand in a store that does not show vendors", () => {
      expect(useProductMaker().getMaker(product)).toBe("Acme");
    });

    it("names the vendor in a store that shows vendors", () => {
      themeSettings.vendor_enabled = true;

      expect(useProductMaker().getMaker(product)).toBe("Vendor Ltd");
    });

    it("names nobody when the product has no such name", () => {
      expect(useProductMaker().getMaker({ brandName: "" })).toBeUndefined();

      themeSettings.vendor_enabled = true;

      expect(useProductMaker().getMaker({ brandName: "Acme" })).toBeUndefined();
    });
  });

  describe("withoutMakerProperty", () => {
    const properties = [{ name: "BRAND" }, { name: "Color" }];

    it("leaves out the brand's property, whatever its case, while the maker line names the brand", () => {
      expect(useProductMaker().withoutMakerProperty(properties, product)).toEqual([{ name: "Color" }]);
    });

    it("keeps the brand's property when the maker line names the vendor", () => {
      themeSettings.vendor_enabled = true;

      expect(useProductMaker().withoutMakerProperty(properties, product)).toEqual(properties);
    });

    it("keeps the brand's property when the product names no brand", () => {
      expect(useProductMaker().withoutMakerProperty(properties, { brandName: undefined })).toEqual(properties);
    });

    it("keeps every property without a product", () => {
      expect(useProductMaker().withoutMakerProperty(properties)).toEqual(properties);
    });
  });

  describe("getLineItemPropertiesWithoutMaker", () => {
    setGlobals({ i18n: { global: { t: (key: string) => key, d: String, n: String } } as unknown as I18n });

    const listedProduct = {
      ...product,
      properties: [
        { name: "Brand", value: "Acme" },
        { name: "Color", value: "Red" },
        { name: "Size", value: "M" },
        { name: "Weight", value: "1 kg" },
      ],
    } as Product;

    function names(properties: Property[]): string[] {
      return properties.map(({ name }) => name);
    }

    it("lists three properties besides the brand the maker line names", () => {
      expect(names(useProductMaker().getLineItemPropertiesWithoutMaker(listedProduct))).toEqual([
        "Color",
        "Size",
        "Weight",
      ]);
    });

    it("keeps the brand when the maker line names the vendor", () => {
      themeSettings.vendor_enabled = true;

      expect(names(useProductMaker().getLineItemPropertiesWithoutMaker(listedProduct))).toEqual([
        "Brand",
        "Color",
        "Size",
      ]);
    });

    it("lists nothing without a product", () => {
      expect(useProductMaker().getLineItemPropertiesWithoutMaker()).toEqual([]);
    });
  });

  describe("hasEyebrow", () => {
    const plainProduct = { hasVariations: false, isConfigurable: false, isPurchased: false };

    it("has nothing to show for a product without a maker, options or a purchase", () => {
      expect(useProductMaker().hasEyebrow(plainProduct)).toBe(false);
    });

    it.each([
      ["a maker", { brandName: "Acme" }],
      ["variations", { hasVariations: true }],
      ["a configuration", { isConfigurable: true }],
      ["a purchase", { isPurchased: true }],
    ])("has something to show for a product with %s", (_, part) => {
      expect(useProductMaker().hasEyebrow({ ...plainProduct, ...part })).toBe(true);
    });

    it("follows the maker the store names", () => {
      themeSettings.vendor_enabled = true;

      expect(useProductMaker().hasEyebrow({ ...plainProduct, brandName: "Acme" })).toBe(false);
    });

    it("leaves the purchase out when asked", () => {
      const { hasEyebrow } = useProductMaker();

      expect(hasEyebrow({ ...plainProduct, isPurchased: true }, { withPurchased: false })).toBe(false);
      expect(hasEyebrow({ ...plainProduct, isPurchased: true, hasVariations: true }, { withPurchased: false })).toBe(
        true,
      );
    });
  });
});
