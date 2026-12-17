import { ProductType } from "@/core/enums";
import type { GetProductsAvailabilityQuery, MoneyFragment, OrderLineItemType } from "@/core/api/graphql/types";

export type ReorderProductType = NonNullable<
  NonNullable<NonNullable<GetProductsAvailabilityQuery["products"]>["items"]>[number]
>;

type ReorderOrderLineType = Pick<
  OrderLineItemType,
  "id" | "productId" | "name" | "sku" | "imageUrl" | "quantity" | "showPlacedPrice"
> & { price?: MoneyFragment; placedPrice?: MoneyFragment };

export type ReorderUnavailableReasonType = "unavailable" | "configurable";

export type ReorderPriceChangeType = "up" | "down";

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
  /** Price per item in the order, as the order shows it. */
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
    // The cart accepts only whole packs, so the quantity is rounded down to a pack and never below the smallest valid one.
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

/** Lines added with fewer units than ordered because of the current stock or quantity limit. */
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
