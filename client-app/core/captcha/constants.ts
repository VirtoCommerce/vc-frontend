export const CAPTCHA_TOKEN_HEADER = "X-Captcha-Token";

/** The form field /connect/token reads the token from. */
export const CAPTCHA_TOKEN_PARAMETER = "captcha_token";

export const CaptchaErrorCode = {
  Required: "CAPTCHA_REQUIRED",
  Invalid: "CAPTCHA_INVALID",
  Unavailable: "CAPTCHA_UNAVAILABLE",
} as const;
