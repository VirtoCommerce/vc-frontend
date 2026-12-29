import { graphqlClient } from "@/core/api/graphql/client";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { AddSavedPaymentMethodDocument } from "@/core/api/graphql/types";
import type { AddSavedPaymentMethodMutation, InputAddSavedPaymentMethod } from "@/core/api/graphql/types";

/**
 * Adds a card. A card that isn't saved comes back with `isSuccess: false` and the reason, not as an error: the bank may
 * have to confirm it first (`requiresAction`), or the same card must wait (`retryAfterSeconds`).
 */
export async function addSavedPaymentMethod(
  command: InputAddSavedPaymentMethod,
): Promise<AddSavedPaymentMethodMutation["addSavedPaymentMethod"]> {
  const { data } = await graphqlClient.mutate({
    mutation: AddSavedPaymentMethodDocument,
    context: SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    variables: { command },
  });

  return data!.addSavedPaymentMethod;
}
