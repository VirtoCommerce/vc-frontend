import { graphqlClient } from "@/core/api/graphql/client";
import { IGNORE_FORBIDDEN_CONTEXT, SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { PushCustomerActivityEventsDocument } from "../../types";
import type { InputPushCustomerActivityEventsType } from "../../types";

/** A failure is the caller's to log, never the visitor's to see: it shows no toast and opens no "access denied" page. */
export async function pushCustomerActivityEvents(
  command: InputPushCustomerActivityEventsType,
  keepalive = false,
): Promise<void> {
  await graphqlClient.mutate({
    mutation: PushCustomerActivityEventsDocument,
    variables: { command },
    context: { ...SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT, ...IGNORE_FORBIDDEN_CONTEXT, fetchOptions: { keepalive } },
  });
}
