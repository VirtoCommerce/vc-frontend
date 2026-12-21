import { computed } from "vue";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { getLineItemProperties } from "@/core/utilities/line-items";
import { BRAND_PROPERTY_NAME } from "@/shared/catalog/constants/product";
import type { Product, Property } from "@/core/api/graphql/types";

export type MakerProductType = Pick<Product, "brandName" | "vendor">;

export type EyebrowProductType = MakerProductType & Pick<Product, "hasVariations" | "isConfigurable" | "isPurchased">;

/** The maker line over a product's name: the vendor in a store that shows vendors, the brand otherwise. */
export function useProductMaker() {
  const { themeContext } = useThemeContext();

  const isVendorEnabled = computed(() => !!themeContext.value?.settings?.vendor_enabled);

  /** Who makes the product, or `undefined` when the store has no such name for it. */
  function getMaker(product: MakerProductType): string | undefined {
    return (isVendorEnabled.value ? product.vendor?.name : product.brandName) || undefined;
  }

  /**
   * The product's properties without the brand's one, whatever its case, while the maker line names the brand. The
   * platform takes `brandName` from that property, so it is there even when the store's brand catalog has no such
   * brand.
   */
  function withoutMakerProperty<T extends { name: string }>(properties: T[], product?: MakerProductType): T[] {
    if (isVendorEnabled.value || !product?.brandName) {
      return properties;
    }

    const brandPropertyName = BRAND_PROPERTY_NAME.toLowerCase();

    return properties.filter((property) => property.name.toLowerCase() !== brandPropertyName);
  }

  /** The properties a line item lists: the brand its eyebrow names is left out before the limit, not after it. */
  function getLineItemPropertiesWithoutMaker(product?: Product): Property[] {
    return getLineItemProperties(product, (properties) => withoutMakerProperty(properties, product));
  }

  /** Whether the product's eyebrow has anything to show. `withPurchased: false` leaves out the bought-before mark. */
  function hasEyebrow(product: EyebrowProductType, options: { withPurchased?: boolean } = {}): boolean {
    const { withPurchased = true } = options;

    return (
      !!getMaker(product) || product.hasVariations || product.isConfigurable || (withPurchased && product.isPurchased)
    );
  }

  return {
    getMaker,
    withoutMakerProperty,
    getLineItemPropertiesWithoutMaker,
    hasEyebrow,
  };
}
