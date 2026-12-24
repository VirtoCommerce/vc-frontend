import { globals } from "@/core/globals";
import { graphqlClient } from "../../../client";
import mutationDocument from "./sendVerifyEmailMutation.graphql";
import type { Mutations, MutationsSendVerifyEmailArgs } from "@/core/api/graphql/types";
import type { HandlesCaptchaErrorsContextType } from "@/core/captcha";

export async function sendVerifyEmail(
  userId: string,
  context?: HandlesCaptchaErrorsContextType,
): Promise<boolean | undefined> {
  const { storeId, cultureName } = globals;

  const response = await graphqlClient.mutate<
    Required<Pick<Mutations, "sendVerifyEmail">>,
    MutationsSendVerifyEmailArgs
  >({
    mutation: mutationDocument,
    variables: {
      command: {
        userId,
        storeId,
        languageCode: cultureName,
      },
    },
    context,
  });

  return response?.data?.sendVerifyEmail;
}
