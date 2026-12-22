import { graphqlClient } from "@/core/api/graphql/client";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { PushCustomerActivityEventsDocument } from "../../types";
import type { InputPushCustomerActivityEventsType } from "../../types";

/** No error toast: a failure is the caller's to log, never the visitor's to see. */
export async function pushCustomerActivityEvents(
  command: InputPushCustomerActivityEventsType,
  keepalive = false,
): Promise<void> {
  await graphqlClient.mutate({
    mutation: PushCustomerActivityEventsDocument,
    variables: { command },
    context: { ...SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT, fetchOptions: { keepalive } },
  });
}
