const MIN_DISCOUNT_FRACTION = 0.05;

/**
 * The discount as a whole percent, e.g. `0.2` → `"20%"`.
 * Returns `undefined` below 5%, which is too small to show.
 */
export function formatDiscountPercent(fraction: number): string | undefined {
  return fraction >= MIN_DISCOUNT_FRACTION ? `${Math.round(fraction * 100)}%` : undefined;
}
