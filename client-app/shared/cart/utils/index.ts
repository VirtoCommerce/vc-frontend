import { sumBy } from "lodash-es";
import { ValidationErrorObjectType } from "@/core/enums";
import { LOYALTY_VALIDATION_ERROR_MESSAGE_KEYS } from "../enums";
import type { ItemForAddBulkItemsToCartResultsModalType } from "../types";
import type {
  ShortCartFragment,
  ShortLineItemFragment,
  LineItemType,
  OrderLineItemType,
  ValidationErrorType,
} from "@/core/api/graphql/types";
import type { NamedValue } from "vue-i18n";

export type LoyaltyValidationMessageType = { code: string; text: string };

/**
 * Single resolver shared by the inline cart/checkout alerts and the Place Order safety-net toast:
 * maps each loyalty `errorCode` to its i18n key and folds `errorParameters` into interpolation
 * params, so the two call sites can never drift apart.
 *
 * @param messageKeys - code → i18n key map (full-length by default, compact variant for tight spaces)
 * @param hasTranslation - optional i18n `te` guard; when provided, codes without a translation are skipped
 */
export function getLoyaltyValidationMessages(
  errors: Pick<ValidationErrorType, "errorCode" | "errorParameters">[],
  options: {
    translate: (key: string, params: NamedValue) => string;
    messageKeys?: Record<string, string>;
    hasTranslation?: (key: string) => boolean;
  },
): LoyaltyValidationMessageType[] {
  const { translate, messageKeys = LOYALTY_VALIDATION_ERROR_MESSAGE_KEYS, hasTranslation } = options;

  return errors.reduce<LoyaltyValidationMessageType[]>((acc, error) => {
    const code = error.errorCode;
    if (!code) {
      return acc;
    }

    const messageKey = messageKeys[code];
    if (!messageKey || (hasTranslation && !hasTranslation(messageKey))) {
      return acc;
    }

    const params = (error.errorParameters ?? []).reduce<Record<string, string | number>>((result, param) => {
      if (param?.key) {
        const parsed = Number(param.value);
        result[param.key] =
          param.value != null && param.value !== "" && !Number.isNaN(parsed) ? parsed : (param.value ?? "");
      }
      return result;
    }, {});

    acc.push({ code, text: translate(messageKey, params) });
    return acc;
  }, []);
}

/**
 * Single definition of "these are the same coupon": the backend matches codes case-insensitively,
 * so the cart domain must too, or the applied coupon and the card the user acted on disagree.
 *
 * A blank code never matches anything, itself included — callers therefore do not need their own
 * `!!code` guard before comparing.
 */
export function isSameCouponCode(code: string | undefined, otherCode: string | undefined): boolean {
  const normalized = code?.trim().toLowerCase();

  return !!normalized && normalized === otherCode?.trim().toLowerCase();
}

type CartItemsType = { items: Pick<ShortLineItemFragment, "productId" | "quantity">[] };

/** How many of a product the cart has more than before, over all its lines: a configuration has a line of its own. */
export function getAddedQuantity(
  cart: CartItemsType | undefined,
  productId: string,
  previousCart?: CartItemsType,
): number {
  return Math.max(getQuantityInCart(cart, productId) - getQuantityInCart(previousCart, productId), 0);
}

function getQuantityInCart(cart: CartItemsType | undefined, productId: string): number {
  const lines = cart?.items.filter((item) => item.productId === productId);

  return sumBy(lines, (item) => item.quantity);
}

/**
 * By the cart an addition answered with: no cart is a request that failed. The quantity has to have grown as well, since
 * the error for a configurable product without its options does not name the product.
 * @param previousCart - the cart before the addition, needed when it may have had the product already
 */
export function isAddedToCart(
  cart: (CartItemsType & Pick<ShortCartFragment, "validationErrors">) | undefined,
  productId: string,
  previousCart?: CartItemsType,
): boolean {
  return (
    !!cart &&
    getAddedQuantity(cart, productId, previousCart) > 0 &&
    !cart.validationErrors.some(
      (error) => error.objectType === ValidationErrorObjectType.CatalogProduct && error.objectId === productId,
    )
  );
}

export function getItemsForAddBulkItemsToCartResultsModal(
  inputItems: OrderLineItemType[] | LineItemType[],
  cart: ShortCartFragment,
  previousCart?: ShortCartFragment,
): ItemForAddBulkItemsToCartResultsModalType[] {
  return inputItems.map<ItemForAddBulkItemsToCartResultsModalType>((item) => ({
    productExists: !!item.product,
    productId: item.productId,
    name: item.name,
    sku: item.sku,
    quantity: item.quantity,
    slug: item.product?.slug,
    isAddedToCart: isAddedToCart(cart, item.productId, previousCart),
  }));
}
