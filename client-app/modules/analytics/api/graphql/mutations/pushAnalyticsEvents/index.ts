import { graphqlClient } from "@/core/api/graphql/client";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { PushAnalyticsEventsDocument } from "../../types";
import type { InputPushAnalyticsEvents } from "../../types";

/** No error toast: a failure is the caller's to log, never the visitor's to see. */
export async function pushAnalyticsEvents(command: InputPushAnalyticsEvents, keepalive = false): Promise<void> {
  await graphqlClient.mutate({
    mutation: PushAnalyticsEventsDocument,
    variables: { command },
    context: { ...SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT, fetchOptions: { keepalive } },
  });
}
