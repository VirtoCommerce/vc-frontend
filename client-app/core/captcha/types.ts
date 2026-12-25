export type CaptchaProviderType = "Turnstile" | "ReCaptchaV3" | "HCaptcha" | "Altcha" | "Simulator";

/** What the backend sends with a captcha refusal: the widget to show and the action to pass to it. */
export type CaptchaChallengeType = {
  code?: string;
  /** One of {@link CaptchaProviderType}; a provider this app does not know shows an error in the dialog. */
  provider: string;
  siteKey: string;
  action?: string;
};

/**
 * Shows the widget and resolves with its token, or with `null` when the user closes it. When `signal` aborts (the request that asked
 * for the check is gone), the widget closes and the promise resolves with `null`.
 */
export type CaptchaChallengeHandlerType = (
  challenge: CaptchaChallengeType,
  signal?: AbortSignal,
) => Promise<string | null>;

/**
 * Operation context of a caller that shows captcha refusals itself (next to its form): the generic error handler then skips them.
 * Other callers get the generic error, so a refusal is never silent.
 */
export type HandlesCaptchaErrorsContextType = { handlesCaptchaErrors?: boolean };
