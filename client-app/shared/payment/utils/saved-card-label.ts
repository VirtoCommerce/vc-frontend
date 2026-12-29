import { Logger } from "@/core/utilities";
import type { GraphQLFormattedError } from "graphql";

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
 * The text shown for a failed saved-card operation. The server's own message (e.g. "This card pays for 2
 * subscriptions.") is not translated, so it only goes to the log; a known error code (the bank declined the card, or
 * the same card must wait before it is checked again) gets its translated text when `t` is given, any other error the
 * translated fallback.
 */
export function savedCardErrorMessage(error: unknown, fallback: string, t?: TranslateType): string {
  Logger.error("saved-cards", error);

  const graphQLErrors = (error as { graphQLErrors?: ReadonlyArray<GraphQLFormattedError> } | null)?.graphQLErrors;
  const known = graphQLErrors?.find(
    ({ extensions }) => typeof extensions?.code === "string" && extensions.code in SAVED_CARD_ERROR_KEYS,
  );
  if (!t || !known) {
    return fallback;
  }

  const data = known.extensions?.data as { retryAfterSeconds?: unknown } | undefined;
  const seconds = Number(data?.retryAfterSeconds);
  const minutes = Math.max(
    1,
    Math.ceil((Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_RETRY_AFTER_SECONDS) / 60),
  );

  return t(SAVED_CARD_ERROR_KEYS[known.extensions!.code as string], { minutes });
}

/**
 * When the bank must confirm a card before it is saved (3-D Secure): where the customer confirms it, and what a payment
 * method's in-page confirmation step needs, as the server sent them with a failed add. Undefined for any other error.
 */
export function savedCardConfirmation(
  error: unknown,
): { recoveryUrl?: string; publicParameters?: Record<string, string> } | undefined {
  const graphQLErrors = (error as { graphQLErrors?: ReadonlyArray<GraphQLFormattedError> } | null)?.graphQLErrors;
  const confirmation = graphQLErrors?.find(({ extensions }) => extensions?.code === "AUTHENTICATION_REQUIRED");
  if (!confirmation) {
    return undefined;
  }

  const data = confirmation.extensions?.data as
    { recoveryUrl?: unknown; publicParameters?: Record<string, string> } | undefined;

  return {
    recoveryUrl: typeof data?.recoveryUrl === "string" ? data.recoveryUrl : undefined,
    publicParameters: data?.publicParameters,
  };
}
