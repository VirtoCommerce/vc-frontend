import { graphqlClient } from "../../../client";
import mutationDocument from "./requestRegistration.graphql";
import type {
  InputRequestRegistrationType,
  RequestRegistrationType,
  Mutations,
  MutationsRequestRegistrationArgs,
} from "@/core/api/graphql/types";
import type { HandlesCaptchaErrorsContextType } from "@/core/captcha";

export async function registerAccount(
  registrationData: InputRequestRegistrationType,
  context?: HandlesCaptchaErrorsContextType,
): Promise<RequestRegistrationType> {
  const { data } = await graphqlClient.mutate<
    Required<Pick<Mutations, "requestRegistration">>,
    MutationsRequestRegistrationArgs
  >({
    mutation: mutationDocument,
    variables: {
      command: registrationData,
    },
    context,
  });

  return data!.requestRegistration;
}
