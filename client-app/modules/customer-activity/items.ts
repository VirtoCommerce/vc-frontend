import { round } from "lodash-es";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { toCSV } from "@/core/utilities/common";
import { Logger } from "@/core/utilities/logger";
import { DEBUG_PREFIX } from "./constants";
import type {
  Breadcrumb,
  BulkLineItemFragment,
  DiscountType,
  LineItemType,
  OrderDiscountType,
  OrderLineItemType,
  Product,
  VariationType,
} from "@/core/api/graphql/types";

/** The GA4 item shape, so reports in different tools agree on one vocabulary. */
export type AnalyticsItemType = {
  index?: number;
  item_id?: string;
  item_name?: string;
  item_brand?: string;
  affiliation?: string;
  currency?: string;
  item_list_id?: string;
  item_list_name?: string;
  price?: number;
  discount?: number;
  quantity?: number;
  promotion_id?: string;
  promotion_name?: string;
  item_category?: string;
  item_category2?: string;
  item_category3?: string;
  item_category4?: string;
  item_category5?: string;
};

export type ConfiguredPriceType = { list: number; actual: number };

type ProductToItemContextType = {
  itemListId?: string;
  itemListName?: string;
  currency?: string;
  configuredPrice?: ConfiguredPriceType;
};

/** The digits the backend keeps of a value. */
const VALUE_PRECISION = 4;

/**
 * GA4's `value`: price times quantity over the items, or nothing rather than a wrong sum when one of them is not known.
 * A cart can hold lines in other currencies than its own, as those paid in points: they are no part of the sum.
 */
export function getItemsValue(
  items: Pick<AnalyticsItemType, "currency" | "price" | "quantity">[],
  currency: string | undefined,
): number | undefined {
  const summed = items.filter((item) => !item.currency || item.currency === currency);
  let total = 0;

  if (items.length && !summed.length) {
    return undefined;
  }

  for (const { price, quantity } of summed) {
    if (price === undefined || quantity === undefined) {
      return undefined;
    }
    total += price * quantity;
  }

  return round(total, VALUE_PRECISION);
}

/**
 * The sum with the currency it is in: that of the items when they all share one, as a cart of products paid in points
 * does, whatever the currency of the page.
 */
export function getItemsTotal(
  items: Pick<AnalyticsItemType, "currency" | "price" | "quantity">[],
  pageCurrency: string | undefined,
): Pick<AnalyticsItemType, "currency"> & { value: number | undefined } {
  const [itemsCurrency, ...others] = new Set(items.map((item) => item.currency || pageCurrency));
  const currency = others.length ? pageCurrency : (itemsCurrency ?? pageCurrency);

  return { currency, value: getItemsValue(items, currency) };
}

/** The platform gives 0, not nothing, for a product without a price. One given away has a list price. */
function getKnownPrice(list: number | undefined, paid: number | undefined): number | undefined {
  return list || paid ? paid : undefined;
}

export function productToAnalyticsItem(
  item: Product | VariationType,
  index?: number,
  context?: ProductToItemContextType,
): AnalyticsItemType {
  const configuredPrice = context?.configuredPrice;
  const categories: Record<string, string> =
    item && typeof item === "object" && "breadcrumbs" in item ? getCategories(item.breadcrumbs) : {};

  const price = configuredPrice
    ? getKnownPrice(configuredPrice.list, configuredPrice.actual)
    : getKnownPrice(item.price?.list?.amount, item.price?.actual?.amount);
  const discount = configuredPrice
    ? Math.max(configuredPrice.list - configuredPrice.actual, 0) || undefined
    : item.price?.discountAmount?.amount;

  return {
    index,
    item_id: item.code,
    item_name: item.name,
    item_brand: getProductBrand(item),
    affiliation: item.vendor?.name ?? getStoreNameAffiliation(),
    // A product paid in points has its price in them, whatever the store's currency. Some queries ask for the code only
    // inside the amounts.
    currency: item.price?.currency || item.price?.actual?.currency?.code || context?.currency,
    item_list_id: context?.itemListId,
    item_list_name: context?.itemListName,
    price,
    discount,
    ...categories,
  };
}

/** Of a line just added in bulk, which comes without its placed price. */
export function bulkLineItemToAnalyticsItem(item: BulkLineItemFragment, index: number): AnalyticsItemType {
  const list = item.listPrice.amount;
  const discount = item.discountAmount.amount;

  return {
    index,
    item_id: item.sku,
    item_name: item.name,
    affiliation: item.vendor?.name,
    currency: item.listPrice.currency?.code,
    discount: round(discount, VALUE_PRECISION),
    price: getKnownPrice(list, round(list - discount, VALUE_PRECISION)),
    quantity: item.quantity,
  };
}

export function lineItemToAnalyticsItem(
  item: LineItemType | OrderLineItemType,
  index?: number,
): AnalyticsItemType & { promotions: string | undefined } {
  const categories: Record<string, string> = getCategories(item.product?.breadcrumbs);

  return {
    index,
    item_id: item.sku,
    item_name: item.name,
    affiliation: item.vendor?.name,
    currency: item.placedPrice?.currency?.code,
    discount: getUnitDiscount(item),
    price: item.placedPrice?.amount,
    quantity: item.quantity,
    promotion_id: item.discounts?.[0]?.promotionId,
    promotion_name:
      item.discounts?.[0] && typeof item.discounts[0] === "object" && "promotionName" in item.discounts[0]
        ? item.discounts?.[0]?.promotionName
        : undefined,
    promotions: !item.discounts?.length
      ? undefined
      : toCSV(
          item.discounts
            ?.map((promotion: DiscountType | OrderDiscountType) =>
              "promotionName" in promotion ? promotion.promotionName : undefined,
            )
            ?.filter(Boolean),
        ),
    ...categories,
  };
}

/** A line of the cart page comes with the discount of all its units only. */
function getUnitDiscount({
  discountAmount,
  discountTotal,
  quantity,
}: LineItemType | OrderLineItemType): number | undefined {
  if (discountAmount) {
    return discountAmount.amount;
  }

  return discountTotal && quantity ? round(discountTotal.amount / quantity, VALUE_PRECISION) : undefined;
}

// useThemeContext() throws if accessed before theme state init — guarded.
function getStoreNameAffiliation(): string | undefined {
  try {
    const { themeContext } = useThemeContext();
    return themeContext.value.storeName || undefined;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "store name not read", e);
    return undefined;
  }
}

function getProductBrand(item: Product | VariationType): string | undefined {
  if ("brand" in item && item.brand?.name) {
    return item.brand.name;
  }
  if ("brandName" in item && item.brandName) {
    return item.brandName;
  }

  const brandProperty = item.properties?.find((property) => property.name?.toLowerCase() === "brand");
  if (brandProperty?.value !== undefined && brandProperty.value !== null) {
    return String(brandProperty.value);
  }

  return undefined;
}

function getCategories(breadcrumbs: Breadcrumb[] | null | undefined): Record<string, string> {
  const categories: Record<string, string> = {};

  (breadcrumbs ?? [])
    .filter((breadcrumb) => breadcrumb.typeName !== "CatalogProduct")
    .slice(0, 5) // first five, according to the documentation
    .forEach((breadcrumb, i) => {
      const number = i + 1;
      categories[`item_category${number > 1 ? number : ""}`] = breadcrumb.title;
    });

  return categories;
}
