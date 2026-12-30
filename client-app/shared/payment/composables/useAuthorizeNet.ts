import { noop, useScriptTag } from "@vueuse/core";
import { authorizePayment } from "@/core/api/graphql";
import { Logger } from "@/core/utilities";
import type { BankCardType } from "../types";
import type { AuthorizePaymentResultType, KeyValueType } from "@/core/api/graphql/types";
import type { MaybeRef } from "vue";

export function useAuthorizeNet(options: { scriptURL: MaybeRef<string>; manualScriptLoading?: boolean }) {
  const { scriptURL, manualScriptLoading = false } = options;

  const { load: loadAcceptJS } = useScriptTag(scriptURL, noop, {
    manual: manualScriptLoading,
  });

  function dispatchData(secureData: Accept.SecureData, handler: Accept.ResponseHandler): void {
    try {
      Accept.dispatchData(secureData, handler);
    } catch (e) {
      Logger.error(`${useAuthorizeNet.name}.${dispatchData.name}`, e);
      // Re-throw so callers can settle their pending tokenization promise instead of
      // hanging forever when Accept.js fails synchronously (handler never fires).
      throw e;
    }
  }

  /**
   * Exchanges the card for a one-time nonce. Resolves to null when Accept.js refuses the card: `onRefused` gets the
   * reasons, so the form can show them and the shopper can correct the card.
   */
  function tokenize(
    card: BankCardType,
    authData: Accept.AuthData,
    onRefused: (messages: Accept.Message[]) => void,
  ): Promise<Accept.OpaqueData | null> {
    const { month, year, number: cardNumber, securityCode: cardCode, cardholderName: fullName } = card;

    return new Promise((resolve, reject) => {
      try {
        dispatchData({ authData, cardData: { cardNumber, month, year, cardCode, fullName } }, (response) => {
          if (response.messages.resultCode === "Error") {
            onRefused(response.messages.message);
            resolve(null);
          } else if (response.opaqueData) {
            resolve(response.opaqueData);
          } else {
            reject(new Error("Authorize.Net returned no opaque data"));
          }
        });
      } catch (e) {
        reject(e instanceof Error ? e : new Error("Authorize.Net dispatchData failed"));
      }
    });
  }

  async function sendOpaqueData(payload: {
    orderId?: string;
    paymentId: string;
    opaqueData: Accept.OpaqueData;
    /** Sent with the payment nonce, e.g. to ask the payment method to save the card. */
    additionalParameters?: KeyValueType[];
  }): Promise<AuthorizePaymentResultType> {
    const { orderId, paymentId, opaqueData, additionalParameters = [] } = payload;
    try {
      return await authorizePayment({
        orderId,
        paymentId,
        parameters: [
          { key: "dataValue", value: opaqueData.dataValue },
          { key: "dataDescriptor", value: opaqueData.dataDescriptor },
          ...additionalParameters,
        ],
      });
    } catch (e) {
      Logger.error(`${useAuthorizeNet.name}.${sendOpaqueData.name}`, e);
      throw e;
    }
  }

  return {
    loadAcceptJS,
    tokenize,
    sendOpaqueData,
  };
}
