import { describe, expect, it, vi } from "vitest";
import { Logger } from "@/core/utilities";
import { addCardErrorMessage, savedCardErrorMessage, savedCardExpiry, savedCardLabel } from "./saved-card-label";

vi.mock("@/core/utilities", () => ({ Logger: { error: vi.fn() } }));

describe("savedCardLabel", () => {
  it("names the card by its brand and last 4 digits", () => {
    expect(savedCardLabel("Visa", "4242", "Karte")).toBe("Visa •••• 4242");
  });

  it("uses the given translated word when the brand is unknown", () => {
    expect(savedCardLabel(null, "4242", "Karte")).toBe("Karte •••• 4242");
    expect(savedCardLabel("", undefined, "Karte")).toBe("Karte •••• ????");
  });
});

describe("savedCardExpiry", () => {
  it("is month/year, or nothing when either is missing", () => {
    expect(savedCardExpiry(12, 2027)).toBe("12/2027");
    expect(savedCardExpiry(null, null)).toBeUndefined();
    expect(savedCardExpiry(12, undefined)).toBeUndefined();
  });
});

describe("savedCardErrorMessage", () => {
  it("shows the translated fallback and keeps the server's message for the log", () => {
    const error = { graphQLErrors: [{ message: "This card pays for 2 subscriptions." }] };

    expect(savedCardErrorMessage(error, "Etwas ist schiefgelaufen.")).toBe("Etwas ist schiefgelaufen.");
    expect(Logger.error).toHaveBeenCalledWith("saved-cards", error);
  });
});

describe("addCardErrorMessage", () => {
  const t = (key: string, named: Record<string, unknown>) => `${key}|${JSON.stringify(named)}`;

  it.each([
    ["SAVED_PAYMENT_METHOD_DECLINED", "declined"],
    ["SAVED_PAYMENT_METHOD_LIMIT_REACHED", "limit_reached"],
    ["AUTHENTICATION_REQUIRED", "authentication_required"],
  ])("shows the translated text of %s", (errorCode, key) => {
    expect(addCardErrorMessage({ errorCode }, "fallback", t)).toBe(
      `shared.payment.saved_cards.errors.${key}|{"minutes":2}`,
    );
  });

  it.each([
    [150, 3],
    [10, 1],
    [undefined, 2],
  ])("after %s seconds asks to wait %s min", (retryAfterSeconds, minutes) => {
    const result = { errorCode: "SAVED_PAYMENT_METHOD_RETRY_LATER", retryAfterSeconds };

    expect(addCardErrorMessage(result, "fallback", t)).toBe(
      `shared.payment.saved_cards.errors.retry_later|{"minutes":${minutes}}`,
    );
  });

  it("shows the fallback for any other failure and keeps the server's message for the log", () => {
    expect(addCardErrorMessage({ errorCode: "SAVED_PAYMENT_METHOD_ERROR", errorMessage: "Oops" }, "fallback", t)).toBe(
      "fallback",
    );
    expect(Logger.error).toHaveBeenCalledWith("saved-cards.add", "SAVED_PAYMENT_METHOD_ERROR", "Oops");
    expect(addCardErrorMessage(undefined, "fallback", t)).toBe("fallback");
  });
});
