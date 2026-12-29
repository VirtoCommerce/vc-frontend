import { describe, expect, it, vi } from "vitest";
import { Logger } from "@/core/utilities";
import { savedCardConfirmation, savedCardErrorMessage, savedCardExpiry, savedCardLabel } from "./saved-card-label";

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

  const t = (key: string, named: Record<string, unknown>) => `${key}|${JSON.stringify(named)}`;

  it("shows the translated text of a declined card", () => {
    const error = {
      graphQLErrors: [{ message: "The card was declined.", extensions: { code: "SAVED_PAYMENT_METHOD_DECLINED" } }],
    };

    expect(savedCardErrorMessage(error, "fallback", t)).toBe(
      'shared.payment.saved_cards.errors.declined|{"minutes":2}',
    );
  });

  it("says how many minutes to wait before the same card is checked again", () => {
    const error = {
      graphQLErrors: [
        {
          message: "Wait.",
          extensions: { code: "SAVED_PAYMENT_METHOD_RETRY_LATER", data: { retryAfterSeconds: 150 } },
        },
      ],
    };

    expect(savedCardErrorMessage(error, "fallback", t)).toBe(
      'shared.payment.saved_cards.errors.retry_later|{"minutes":3}',
    );
  });

  it("asks to remove a card when there is no room for another", () => {
    const error = {
      graphQLErrors: [{ message: "No room.", extensions: { code: "SAVED_PAYMENT_METHOD_LIMIT_REACHED" } }],
    };

    expect(savedCardErrorMessage(error, "fallback", t)).toMatch(
      /^shared\.payment\.saved_cards\.errors\.limit_reached\|/,
    );
  });

  it("asks to confirm the card with the bank", () => {
    const error = {
      graphQLErrors: [{ message: "Confirm.", extensions: { code: "AUTHENTICATION_REQUIRED" } }],
    };

    expect(savedCardErrorMessage(error, "fallback", t)).toMatch(
      /^shared\.payment\.saved_cards\.errors\.authentication_required\|/,
    );
  });

  it("keeps the fallback for any other error code", () => {
    const error = { graphQLErrors: [{ message: "Oops", extensions: { code: "SAVED_PAYMENT_METHOD_ERROR" } }] };

    expect(savedCardErrorMessage(error, "fallback", t)).toBe("fallback");
  });
});

describe("savedCardConfirmation", () => {
  it("says where the bank confirms the card", () => {
    const error = {
      graphQLErrors: [
        {
          message: "Confirm.",
          extensions: {
            code: "AUTHENTICATION_REQUIRED",
            data: { recoveryUrl: "https://provider.example/3ds", publicParameters: { clientSecret: "secret-1" } },
          },
        },
      ],
    };

    expect(savedCardConfirmation(error)).toEqual({
      recoveryUrl: "https://provider.example/3ds",
      publicParameters: { clientSecret: "secret-1" },
    });
  });

  it("is undefined for any other error", () => {
    const error = { graphQLErrors: [{ message: "Declined.", extensions: { code: "SAVED_PAYMENT_METHOD_DECLINED" } }] };

    expect(savedCardConfirmation(error)).toBeUndefined();
    expect(savedCardConfirmation(new Error("network"))).toBeUndefined();
  });
});
