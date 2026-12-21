import { onError } from "@apollo/client/link/error";
import { errorHandler as serverErrorHandler } from "@/core/api/common";
import { GraphQLErrorCode } from "@/core/api/graphql/enums";
import { hasErrorCode, toServerError } from "@/core/api/graphql/utils";
import { isCaptchaCode, isCaptchaError } from "@/core/captcha";
import { serializeError } from "@/core/utilities";
import { TabsType, userLockedEvent, passwordExpiredEvent, useBroadcast, graphqlErrorEvent } from "@/shared/broadcast";
import type { ErrorNotificationsContextType, IgnoreForbiddenContextType } from "@/core/api/graphql/consts";
import type { HandlesCaptchaErrorsContextType } from "@/core/captcha";

export const errorHandlerLink = onError(
  ({ operation, networkError: responseNetworkError, graphQLErrors: responseErrors }) => {
    const broadcast = useBroadcast();
    const { suppressErrorNotifications, ignoreForbidden, handlesCaptchaErrors } =
      operation.getContext() as ErrorNotificationsContextType &
        IgnoreForbiddenContextType &
        HandlesCaptchaErrorsContextType;

    // A captcha the user closed or failed is shown by the form that sent the request: only its own captcha errors are skipped here
    const skipCaptcha = handlesCaptchaErrors === true;
    const networkError =
      skipCaptcha && isCaptchaError({ networkError: responseNetworkError }) ? undefined : responseNetworkError;
    const uncaughtErrors = skipCaptcha
      ? responseErrors?.filter(({ extensions }) => !isCaptchaCode(extensions?.code))
      : responseErrors;
    const graphQLErrors = ignoreForbidden
      ? uncaughtErrors?.filter(({ extensions }) => extensions?.code !== GraphQLErrorCode.Forbidden)
      : uncaughtErrors;

    const userLockedError = hasErrorCode(graphQLErrors, GraphQLErrorCode.UserLocked);
    const passwordExpired = hasErrorCode(graphQLErrors, GraphQLErrorCode.PasswordExpired);

    // See SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT: only the generic toasts are opt-out, the auth outcomes below are not.
    // Both inputs that only ever mean `Unhandled` are dropped for an opted-out operation — a network error, and
    // the `""`-coded errors `toServerError` resolves ahead of the auth codes — so an auth code still gets through.
    const serverError = suppressErrorNotifications
      ? toServerError(
          undefined,
          graphQLErrors?.filter(({ extensions }) => extensions?.code !== GraphQLErrorCode.Unhandled),
        )
      : toServerError(networkError, graphQLErrors);

    if (serverError !== undefined) {
      const errorData = networkError ? serializeError(networkError) : graphQLErrors;
      serverErrorHandler(serverError, JSON.stringify(errorData));
    } else if (userLockedError) {
      void broadcast.emit(userLockedEvent, undefined, TabsType.ALL);
    } else if (passwordExpired) {
      void broadcast.emit(passwordExpiredEvent, undefined, TabsType.CURRENT);
    } else if (graphQLErrors?.length && !suppressErrorNotifications) {
      void broadcast.emit(graphqlErrorEvent, graphQLErrors, TabsType.ALL);
    }
  },
);
