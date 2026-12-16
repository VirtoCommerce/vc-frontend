import { ProductType } from "@/core/enums";
import type { GetProductsAvailabilityQuery, MoneyType, OrderLineItemType } from "@/core/api/graphql/types";

export type ReorderProductType = NonNullable<
  NonNullable<NonNullable<GetProductsAvailabilityQuery["products"]>["items"]>[number]
>;

type ReorderOrderLineType = Pick<
  OrderLineItemType,
  "id" | "productId" | "name" | "sku" | "imageUrl" | "quantity" | "showPlacedPrice"
> & { placedPrice?: ReorderMoneyType };

// The reorder needs only what it compares and shows, so the narrower money fragments of other lists fit too.
type ReorderMoneyType = Pick<MoneyType, "amount" | "formattedAmount"> & {
  currency: Pick<MoneyType["currency"], "code">;
};

export type ReorderUnavailableReasonType = "unavailable" | "configurable";

export type PriceChangeType = "up" | "down";

export type ReorderLineType = {
  id: string;
  productId: string;
  name: string;
  sku: string;
  imageUrl?: string;
  orderedQuantity: number;
  /** The quantity to add: the ordered one, kept within the product's current limits and stock. */
  quantity: number;
  minQuantity: number;
  maxQuantity?: number;
  packSize: number;
  product?: ReorderProductType;
  /** Set when the line cannot be added to the cart from here. */
  unavailableReason?: ReorderUnavailableReasonType;
  /** Price paid in the order, when it can be shown and compared with the current one. */
  placedPrice?: ReorderMoneyType;
  priceChange?: PriceChangeType;
};

function getUnavailableReason(product: ReorderProductType | undefined): ReorderUnavailableReasonType | undefined {
  if (!product) {
    return "unavailable";
  }

  // A configured product needs its options picked again on the product page.
  if (product.isConfigurable) {
    return "configurable";
  }

  const { isActive, isAvailable, isBuyable, isInStock } = product.availabilityData;
  const isPhysical = product.productType !== ProductType.Digital;

  if (!isActive || !isAvailable || !isBuyable || (isPhysical && !isInStock) || !product.price.actual.amount) {
    return "unavailable";
  }

  return undefined;
}

export function getReorderMaxQuantity(product: ReorderProductType): number | undefined {
  const limits = [product.maxQuantity, product.availabilityData.availableQuantity].filter(
    (value): value is number => !!value && value > 0,
  );

  return limits.length ? Math.min(...limits) : undefined;
}

function getPriceChange(line: ReorderOrderLineType, product: ReorderProductType): PriceChangeType | undefined {
  const placed = line.placedPrice;
  const current = product.price.actual;

  if (!line.showPlacedPrice || placed?.currency.code !== current.currency.code) {
    return undefined;
  }

  if (current.amount > placed.amount) {
    return "up";
  }

  return current.amount < placed.amount ? "down" : undefined;
}

export function getReorderLines(orderLines: ReorderOrderLineType[], products: ReorderProductType[]): ReorderLineType[] {
  const productsById = new Map(products.map((product) => [product.id, product]));

  return orderLines.map((line) => {
    const product = productsById.get(line.productId);
    const unavailableReason = getUnavailableReason(product);
    const minQuantity = Math.max(product?.minQuantity ?? 1, 1);
    const maxQuantity = product ? getReorderMaxQuantity(product) : undefined;
    const quantity = Math.max(Math.min(line.quantity, maxQuantity ?? line.quantity), minQuantity);

    return {
      id: line.id,
      productId: line.productId,
      name: line.name,
      sku: line.sku,
      imageUrl: line.imageUrl ?? undefined,
      orderedQuantity: line.quantity,
      quantity,
      minQuantity,
      maxQuantity,
      packSize: product?.packSize || 1,
      product,
      unavailableReason,
      placedPrice: line.showPlacedPrice ? line.placedPrice : undefined,
      priceChange: product && !unavailableReason ? getPriceChange(line, product) : undefined,
    };
  });
}

/** Lines added with fewer units than ordered because of the current stock or quantity limit. */
export function isReorderLineLimited(line: ReorderLineType): boolean {
  return line.quantity < line.orderedQuantity && !!line.maxQuantity && line.quantity >= line.maxQuantity;
}
