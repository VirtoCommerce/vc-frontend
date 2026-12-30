import { ProductType } from "@/core/enums";
import type { GetProductsAvailabilityQuery, MoneyFragment, OrderLineItemType } from "@/core/api/graphql/types";

export type ReorderProductType = NonNullable<
  NonNullable<NonNullable<GetProductsAvailabilityQuery["products"]>["items"]>[number]
>;

type ReorderOrderLineType = Pick<
  OrderLineItemType,
  "id" | "productId" | "name" | "sku" | "imageUrl" | "quantity" | "showPlacedPrice"
> & { price?: MoneyFragment; placedPrice?: MoneyFragment };

export type ReorderUnavailableReasonType = "unavailable" | "outOfStock" | "configurable";

export type ReorderPriceChangeType = "up" | "down";

export type ReorderLineType = {
  id: string;
  productId: string;
  name: string;
  sku: string;
  imageUrl?: string;
  orderedQuantity: number;
  quantity: number;
  minQuantity: number;
  maxQuantity?: number;
  packSize: number;
  product?: ReorderProductType;
  unavailableReason?: ReorderUnavailableReasonType;
  /** The per-item price the order showed, to compare with today's price. */
  paidPrice?: MoneyFragment;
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

  if (!isActive || !isBuyable || !product.price.actual.amount) {
    return "unavailable";
  }

  // Goes before the general availability check, which a product with no stock fails as well.
  if (isPhysical && !isInStock) {
    return "outOfStock";
  }

  if (!isAvailable) {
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

// The cart keeps one line per product, so order lines of the same product are reordered as one.
function mergeLinesByProduct(orderLines: ReorderOrderLineType[]): ReorderOrderLineType[] {
  const linesByProductId = new Map<string, ReorderOrderLineType>();

  for (const line of orderLines) {
    const sameProductLine = linesByProductId.get(line.productId);

    linesByProductId.set(
      line.productId,
      sameProductLine ? { ...sameProductLine, quantity: sameProductLine.quantity + line.quantity } : line,
    );
  }

  return [...linesByProductId.values()];
}

export function getReorderLines(orderLines: ReorderOrderLineType[], products: ReorderProductType[]): ReorderLineType[] {
  const productsById = new Map(products.map((product) => [product.id, product]));

  return mergeLinesByProduct(orderLines).map((line) => {
    const product = productsById.get(line.productId);
    const minQuantity = Math.max(product?.minQuantity ?? 1, 1);
    const maxQuantity = product ? getReorderMaxQuantity(product) : undefined;
    const packSize = product?.packSize || 1;
    // The cart accepts only whole packs.
    const smallestQuantity = Math.ceil(minQuantity / packSize) * packSize;
    const limitedQuantity = Math.min(line.quantity, maxQuantity ?? line.quantity);
    const quantity = Math.max(Math.floor(limitedQuantity / packSize) * packSize, smallestQuantity);
    const availableQuantity = product?.availabilityData.availableQuantity ?? 0;
    const isQuantityImpossible = availableQuantity < 0 || (maxQuantity !== undefined && smallestQuantity > maxQuantity);
    const unavailableReason = getUnavailableReason(product) ?? (isQuantityImpossible ? "unavailable" : undefined);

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
      packSize,
      product,
      unavailableReason,
      paidPrice: line.showPlacedPrice ? line.placedPrice : line.price,
    };
  });
}

/** Only the stock or quantity limit counts, not pack rounding. */
export function isReorderLineLimited(line: ReorderLineType): boolean {
  return (
    !!line.maxQuantity &&
    line.orderedQuantity > line.maxQuantity &&
    line.quantity < line.orderedQuantity &&
    line.quantity + line.packSize > line.maxQuantity
  );
}

export function getReorderPriceChange(
  paidPrice: MoneyFragment | undefined,
  currentPrice: MoneyFragment | undefined,
): ReorderPriceChangeType | undefined {
  if (!paidPrice || !currentPrice) {
    return undefined;
  }

  if (paidPrice.currency.code !== currentPrice.currency.code) {
    return undefined;
  }

  if (currentPrice.amount > paidPrice.amount) {
    return "up";
  }

  return currentPrice.amount < paidPrice.amount ? "down" : undefined;
}
