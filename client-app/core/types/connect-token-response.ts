import type { CaptchaChallengeType } from "@/core/captcha";
export type TwoFactorProviderType = {
  name: string;
  destination?: string;
};

export type TwoFactorChallengeType = {
  twoFactorToken: string;
  provider?: string;
  providers?: Array<TwoFactorProviderType>;
  resendSecondsRemaining?: number;
};

type IdentityErrorType = {
  code?: string;
  description?: string;
};

export type ConnectTokenResponseType = {
  expires_in?: number;
  access_token?: string;
  refresh_token?: string;
  errors?: Array<IdentityErrorType>;
  error?: string;
  token_type?: string;
  lockoutSecondsRemaining?: number;
  /** Set when the sign-in was refused for a captcha: the widget to show before repeating it. */
  captcha?: CaptchaChallengeType | null;
} & Partial<TwoFactorChallengeType>;
