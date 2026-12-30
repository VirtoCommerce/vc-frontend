import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthorizeNet } from "./useAuthorizeNet";

vi.mock("@/core/api/graphql", () => ({ authorizePayment: vi.fn() }));
vi.mock("@/core/utilities", () => ({ Logger: { error: vi.fn() } }));

const card = { cardholderName: "Jane Doe", number: "4242", month: "12", year: "30", securityCode: "123" };
const authData = { apiLoginID: "login", clientKey: "key" };

describe("useAuthorizeNet: tokenize", () => {
  const dispatchData = vi.fn();
  const { tokenize } = useAuthorizeNet({ scriptURL: "https://example.test/accept.js", manualScriptLoading: true });

  beforeEach(() => vi.stubGlobal("Accept", { dispatchData }));

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  function respond(response: unknown) {
    dispatchData.mockImplementation((_: unknown, handler: (response: unknown) => void) => handler(response));
  }

  it("exchanges the card for a nonce", async () => {
    const opaqueData = { dataDescriptor: "d", dataValue: "nonce" };
    respond({ messages: { resultCode: "Ok", message: [] }, opaqueData });

    expect(await tokenize(card, authData, vi.fn())).toEqual(opaqueData);
    expect(dispatchData.mock.calls[0][0]).toEqual({
      authData,
      cardData: { cardNumber: "4242", month: "12", year: "30", cardCode: "123", fullName: "Jane Doe" },
    });
  });

  it("gives the reasons and no nonce when the card is refused", async () => {
    const message = [{ code: "E_WC_05", text: "Invalid card number" }];
    respond({ messages: { resultCode: "Error", message } });
    const onRefused = vi.fn();

    expect(await tokenize(card, authData, onRefused)).toBeNull();
    expect(onRefused).toHaveBeenCalledWith(message);
  });

  it("fails instead of staying silent when an approved answer has no nonce", async () => {
    respond({ messages: { resultCode: "Ok", message: [] } });

    await expect(tokenize(card, authData, vi.fn())).rejects.toThrow("no opaque data");
  });

  it("fails when Accept.js throws", async () => {
    dispatchData.mockImplementation(() => {
      throw new Error("not loaded");
    });

    await expect(tokenize(card, authData, vi.fn())).rejects.toThrow("not loaded");
  });
});
