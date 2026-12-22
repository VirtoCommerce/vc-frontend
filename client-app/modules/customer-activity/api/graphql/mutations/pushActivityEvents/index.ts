import { graphqlClient } from "@/core/api/graphql/client";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { PushActivityEventsDocument } from "../../types";
import type { InputPushActivityEventsType } from "../../types";

/** No error toast: a failure is the caller's to log, never the visitor's to see. */
export async function pushActivityEvents(command: InputPushActivityEventsType, keepalive = false): Promise<void> {
  await graphqlClient.mutate({
    mutation: PushActivityEventsDocument,
    variables: { command },
    context: { ...SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT, fetchOptions: { keepalive } },
  });
}
