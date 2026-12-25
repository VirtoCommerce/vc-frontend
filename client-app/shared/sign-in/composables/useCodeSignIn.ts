import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { errorHandler, HttpError, toServerError, useFetch } from "@/core/api/common";
import { CAPTCHA_TOKEN_HEADER, isCaptchaCode, isCaptchaRetryableCode, requestCaptchaToken } from "@/core/captcha";
import { useAnalytics, useAuth } from "@/core/composables";
import { Logger } from "@/core/utilities";
import { useSignMeIn } from "@/shared/account/composables";
import type { IdentityErrorType } from "@/core/api/graphql/types";
import type { CaptchaChallengeType } from "@/core/captcha";

export interface ICodeSignInResponse {
  succeeded: boolean;
  error?: IdentityErrorType;
  lockoutSecondsRemaining?: number;
  tokensDiscarded?: boolean;
}

interface ISendCodeResult<TResponse> {
  response?: TResponse;
  /** Why the platform refused the request for a captcha */
  challenge?: CaptchaChallengeType;
}

interface IExchangeCodeOptions {
  onExchanged: () => Promise<unknown>;
  trackAnalytics?: boolean;
}

export function useCodeSignIn(loginMethod: string) {
  const loading = ref(false);
  const { t } = useI18n();
  const { errors: authErrors, lockoutSecondsRemaining, revokeTokens } = useAuth();
  const { signIn, errors: signInErrors, resetErrors: resetSignInErrors } = useSignMeIn();
  const { analytics } = useAnalytics();

  async function sendCode<TResponse extends ICodeSignInResponse>(
    url: string,
    body: Record<string, unknown>,
  ): Promise<TResponse | undefined> {
    loading.value = true;
    resetSignInErrors();

    try {
      let result = await postCode<TResponse>(url, body);

      if (result.challenge && isCaptchaRetryableCode(result.challenge.code)) {
        const captchaToken = await requestCaptchaToken(result.challenge);

        if (captchaToken) {
          result = await postCode<TResponse>(url, body, captchaToken);
        }
      }

      if (result.challenge) {
        return { succeeded: false, error: getCaptchaError(result.challenge) } as TResponse;
      }

      return result.response;
    } finally {
      loading.value = false;
    }
  }

  async function postCode<TResponse>(
    url: string,
    body: Record<string, unknown>,
    captchaToken?: string,
  ): Promise<ISendCodeResult<TResponse>> {
    let challenge: CaptchaChallengeType | undefined;

    const { data } = await useFetch(
      url,
      { headers: captchaToken ? { [CAPTCHA_TOKEN_HEADER]: captchaToken } : {} },
      {
        onFetchError: (context) => {
          const captcha = (context.data as { captcha?: CaptchaChallengeType } | null)?.captcha;

          if (isCaptchaCode(captcha?.code)) {
            // The form shows a captcha refusal itself
            challenge = captcha;
          } else if (context.response?.status !== HttpError.BAD_REQUEST) {
            errorHandler(toServerError(context.error, context.response?.status), JSON.stringify(context.error));
          }
          return context;
        },
      },
    )
      .post(body)
      .json<TResponse>();

    return { response: data.value ?? undefined, challenge };
  }

  /** The sign-in form's messages are named by the lower-case code, as /connect/token returns it. */
  function getCaptchaError({ code }: CaptchaChallengeType): IdentityErrorType {
    return { ...getGenericError(), code: code?.toLowerCase() };
  }

  async function exchangeCode(
    exchange: () => Promise<void>,
    { onExchanged, trackAnalytics = true }: IExchangeCodeOptions,
  ): Promise<ICodeSignInResponse | undefined> {
    loading.value = true;

    function track(success: boolean, errors?: string) {
      if (trackAnalytics) {
        analytics("login", loginMethod, success ? { success } : { success, errors });
      }
    }

    try {
      let tokenExchangeError: unknown;

      try {
        await exchange();
      } catch (e) {
        // getToken(true) rejects on any non-2xx /connect/token response, but authErrors is
        // already populated from the response body by then - handle it below like any other
        // error outcome, and only treat this as unrecoverable if no structured error came back.
        tokenExchangeError = e;
      }

      const error = authErrors.value?.[0];
      if (error) {
        track(false, error.code ?? error.description);
        return { succeeded: false, error, lockoutSecondsRemaining: lockoutSecondsRemaining.value };
      }

      if (tokenExchangeError) {
        throw tokenExchangeError;
      }

      try {
        await onExchanged();
      } catch (e) {
        await revokeTokens();
        Logger.error(`${useCodeSignIn.name}.${exchangeCode.name}`, e);
        track(false, e instanceof Error ? e.message : String(e));
        return { succeeded: false, error: getGenericError(), tokensDiscarded: true };
      }

      track(true);
      return { succeeded: true };
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      Logger.error(`${useCodeSignIn.name}.${exchangeCode.name}`, e);
      track(false, error.message);
      return undefined;
    } finally {
      loading.value = false;
    }
  }

  function getGenericError(): IdentityErrorType {
    return { description: t("common.messages.something_went_wrong") };
  }

  function showError(error?: IdentityErrorType) {
    signInErrors.value = [error ?? getGenericError()];
  }

  return {
    loading,
    signInErrors,
    resetSignInErrors,
    signIn,
    sendCode,
    exchangeCode,
    showError,
  };
}
