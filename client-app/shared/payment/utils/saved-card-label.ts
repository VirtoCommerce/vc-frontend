import { Logger } from "@/core/utilities";
import type { AddSavedPaymentMethodMutation } from "@/core/api/graphql/types";

/**
 * How a saved card is named to the customer: brand and last 4 digits, never more of the number.
 * `fallbackBrand` is the translated word for a card whose brand is unknown, e.g. `t("shared.payment.saved_cards.card")`.
 */
export function savedCardLabel(
  brand: string | null | undefined,
  last4: string | null | undefined,
  fallbackBrand: string,
): string {
  return `${brand || fallbackBrand} •••• ${last4 ?? "????"}`;
}

/** The card's expiry as "MM/YY", or undefined when either part is missing. */
export function savedCardExpiry(
  month: string | number | null | undefined,
  year: string | number | null | undefined,
): string | undefined {
  return month && year ? `${month}/${year}` : undefined;
}

type TranslateType = (key: string, named: Record<string, unknown>) => string;

/** The server's saved-card error codes that have their own translated text. */
const SAVED_CARD_ERROR_KEYS: Record<string, string> = {
  SAVED_PAYMENT_METHOD_DECLINED: "shared.payment.saved_cards.errors.declined",
  SAVED_PAYMENT_METHOD_RETRY_LATER: "shared.payment.saved_cards.errors.retry_later",
  SAVED_PAYMENT_METHOD_LIMIT_REACHED: "shared.payment.saved_cards.errors.limit_reached",
  AUTHENTICATION_REQUIRED: "shared.payment.saved_cards.errors.authentication_required",
};

/** A default wait for the same card to be checked again, used when the server does not say how long to wait. */
const DEFAULT_RETRY_AFTER_SECONDS = 120;

/**
 * The text shown when removing a card or making it the default failed. The server's own message (e.g. "This card pays
 * for 2 subscriptions.") is not translated, so it only goes to the log.
 */
export function savedCardErrorMessage(error: unknown, fallback: string): string {
  Logger.error("saved-cards", error);

  return fallback;
}

type AddCardResultType = NonNullable<AddSavedPaymentMethodMutation["addSavedPaymentMethod"]>;

/**
 * The text shown when a card was not added. The server's own message is not translated, so it only goes to the log; a
 * known error code (the bank declined the card, or the same card must wait before it is checked again) gets its
 * translated text, any other the translated fallback.
 */
export function addCardErrorMessage(
  result: Pick<AddCardResultType, "errorCode" | "errorMessage" | "retryAfterSeconds"> | undefined,
  fallback: string,
  t: TranslateType,
): string {
  Logger.error("saved-cards.add", result?.errorCode, result?.errorMessage);

  const key = result?.errorCode ? SAVED_CARD_ERROR_KEYS[result.errorCode] : undefined;
  if (!key) {
    return fallback;
  }

  const minutes = Math.max(1, Math.ceil((result?.retryAfterSeconds || DEFAULT_RETRY_AFTER_SECONDS) / 60));

  return t(key, { minutes });
}
