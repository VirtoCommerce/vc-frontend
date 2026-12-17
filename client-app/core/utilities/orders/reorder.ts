import { ProductType } from "@/core/enums";
import type { GetProductsAvailabilityQuery, OrderLineItemType } from "@/core/api/graphql/types";

export type ReorderProductType = NonNullable<
  NonNullable<NonNullable<GetProductsAvailabilityQuery["products"]>["items"]>[number]
>;

type ReorderOrderLineType = Pick<OrderLineItemType, "id" | "productId" | "name" | "sku" | "imageUrl" | "quantity">;

export type ReorderUnavailableReasonType = "unavailable" | "configurable";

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
};

function getUnavailableReason(product: ReorderProductType | undefined): ReorderUnavailableReasonType | undefined {
  if (!product) {
    return "unavailable";
  }

  // A configured product needs its options picked again on the product page.
  if (product.isConfigurable) {
    return "configurable";
  }

  const { isActive, isAvailable, isBuyable, isInStock, availableQuantity } = product.availabilityData;
  const isPhysical = product.productType !== ProductType.Digital;
  const isStockBelowMinimum =
    !!availableQuantity && availableQuantity < Math.max(product.minQuantity ?? 1, product.packSize);

  if (
    !isActive ||
    !isAvailable ||
    !isBuyable ||
    (isPhysical && !isInStock) ||
    isStockBelowMinimum ||
    !product.price.actual.amount
  ) {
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

export function getReorderLines(orderLines: ReorderOrderLineType[], products: ReorderProductType[]): ReorderLineType[] {
  const productsById = new Map(products.map((product) => [product.id, product]));

  return orderLines.map((line) => {
    const product = productsById.get(line.productId);
    const minQuantity = Math.max(product?.minQuantity ?? 1, 1);
    const maxQuantity = product ? getReorderMaxQuantity(product) : undefined;
    const packSize = product?.packSize || 1;
    // The cart accepts only whole packs, so the quantity is rounded down to a pack and never below the smallest valid one.
    const smallestQuantity = Math.ceil(minQuantity / packSize) * packSize;
    const limitedQuantity = Math.min(line.quantity, maxQuantity ?? line.quantity);
    const quantity = Math.max(Math.floor(limitedQuantity / packSize) * packSize, smallestQuantity);
    const isQuantityImpossible = maxQuantity !== undefined && smallestQuantity > maxQuantity;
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
    };
  });
}

/** Lines added with fewer units than ordered because of the current stock or quantity limit. */
export function isReorderLineLimited(line: ReorderLineType): boolean {
  return line.quantity < line.orderedQuantity && !!line.maxQuantity && line.orderedQuantity > line.maxQuantity;
}
