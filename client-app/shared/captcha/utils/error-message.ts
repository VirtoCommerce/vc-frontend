import { CaptchaErrorCode, getCaptchaErrorCode } from "@/core/captcha";

/**
 * The locale key of the message for a request refused for a captcha (the check was closed, failed or is down),
 * or `undefined` when the error is not a captcha refusal and the form should handle it as any other.
 */
export function getCaptchaErrorMessageKey(error: unknown): string | undefined {
  const code = getCaptchaErrorCode(error);
  if (!code) {
    return undefined;
  }

  return code === CaptchaErrorCode.Unavailable
    ? "common.messages.captcha_unavailable"
    : "common.messages.captcha_failed";
}
