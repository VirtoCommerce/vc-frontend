import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { useCodeSignIn } from "./useCodeSignIn";
import type { CaptchaChallengeType } from "@/core/captcha";

type RefusalType = { status: number; data: unknown };
type FetchOptionsType = {
  onFetchError: (context: { data: unknown; error: unknown; response: { status: number } }) => unknown;
};

const { errorHandler, requestCaptchaToken, sendRequest } = vi.hoisted(() => ({
  errorHandler: vi.fn(),
  requestCaptchaToken: vi.fn<(challenge: CaptchaChallengeType) => Promise<string | null>>(),
  sendRequest: vi.fn<(headers: Record<string, string>) => { data?: unknown; refusal?: RefusalType }>(),
}));

vi.mock("@/core/composables", () => ({
  useAuth: () => ({ errors: ref(), lockoutSecondsRemaining: ref(), revokeTokens: vi.fn() }),
  useAnalytics: () => ({ analytics: vi.fn() }),
}));
vi.mock("@/shared/account/composables", () => ({
  useSignMeIn: () => ({ signIn: vi.fn(), errors: ref(), resetErrors: vi.fn() }),
}));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock("@/core/captcha", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/captcha")>()),
  requestCaptchaToken,
}));
vi.mock("@/core/api/common", () => ({
  errorHandler,
  HttpError: { BAD_REQUEST: 400 },
  toServerError: () => "unhandled",
  useFetch: (_url: string, { headers }: { headers: Record<string, string> }, { onFetchError }: FetchOptionsType) => ({
    post: () => ({
      json: () => {
        const { data, refusal } = sendRequest(headers);
        if (refusal) {
          onFetchError({ data: refusal.data, error: "error", response: { status: refusal.status } });
        }
        return Promise.resolve({ data: ref(refusal ? null : data) });
      },
    }),
  }),
}));

function refuse(code: string, status = 403) {
  return { refusal: { status, data: { code, captcha: { code, provider: "Turnstile", siteKey: "key" } } } };
}

describe("useCodeSignIn sendCode", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("sends the request once when no captcha is needed", async () => {
    sendRequest.mockReturnValue({ data: { succeeded: true } });

    const result = await useCodeSignIn("otp").sendCode("/api/otp/request", {});

    expect(result).toEqual({ succeeded: true });
    expect(sendRequest.mock.calls).toEqual([[{}]]);
    expect(requestCaptchaToken).not.toHaveBeenCalled();
  });

  it("shows the check and repeats the request with the token", async () => {
    sendRequest.mockReturnValueOnce(refuse("CAPTCHA_REQUIRED")).mockReturnValueOnce({ data: { succeeded: true } });
    requestCaptchaToken.mockResolvedValue("token-1");
    const { sendCode, loading } = useCodeSignIn("otp");

    const result = await sendCode("/api/otp/request", {});

    expect(result).toEqual({ succeeded: true });
    expect(sendRequest).toHaveBeenLastCalledWith({ "X-Captcha-Token": "token-1" });
    expect(errorHandler).not.toHaveBeenCalled();
    expect(loading.value).toBe(false);
  });

  it("returns the refusal when the check is closed", async () => {
    sendRequest.mockReturnValue(refuse("CAPTCHA_REQUIRED"));
    requestCaptchaToken.mockResolvedValue(null);

    const result = await useCodeSignIn("otp").sendCode("/api/otp/request", {});

    expect(result).toMatchObject({ succeeded: false, error: { code: "captcha_required" } });
    expect(sendRequest).toHaveBeenCalledTimes(1);
  });

  it("does not ask a second time when the token is refused", async () => {
    sendRequest.mockReturnValueOnce(refuse("CAPTCHA_REQUIRED")).mockReturnValueOnce(refuse("CAPTCHA_INVALID"));
    requestCaptchaToken.mockResolvedValue("token-1");

    const result = await useCodeSignIn("otp").sendCode("/api/otp/request", {});

    expect(result).toMatchObject({ succeeded: false, error: { code: "captcha_invalid" } });
    expect(requestCaptchaToken).toHaveBeenCalledTimes(1);
  });

  it("reports an unavailable provider without showing the check", async () => {
    sendRequest.mockReturnValue(refuse("CAPTCHA_UNAVAILABLE", 503));

    const result = await useCodeSignIn("otp").sendCode("/api/otp/request", {});

    expect(result).toMatchObject({ succeeded: false, error: { code: "captcha_unavailable" } });
    expect(requestCaptchaToken).not.toHaveBeenCalled();
    expect(errorHandler).not.toHaveBeenCalled();
  });

  it("leaves other failures to the common error handler", async () => {
    sendRequest.mockReturnValue({ refusal: { status: 500, data: null } });

    const result = await useCodeSignIn("otp").sendCode("/api/otp/request", {});

    expect(result).toBeUndefined();
    expect(errorHandler).toHaveBeenCalledTimes(1);
  });
});
