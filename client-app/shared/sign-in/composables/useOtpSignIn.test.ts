import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

vi.mock("@/core/composables", () => {
  const otpSignIn = vi.fn<(params: Record<string, string>) => Promise<void>>();
  const authErrors = ref<{ code: string; description: string }[]>();
  const lockoutSecondsRemaining = ref<number>();
  const revokeTokens = vi.fn();
  const analytics = vi.fn();

  return {
    __mockAuthState: { otpSignIn, authErrors, lockoutSecondsRemaining, revokeTokens },
    __mockAnalyticsState: { analytics },
    useAuth: () => ({ otpSignIn, errors: authErrors, lockoutSecondsRemaining, revokeTokens }),
    useAnalytics: () => ({ analytics }),
  };
});

vi.mock("@/shared/account/composables", () => {
  const signIn = vi.fn<() => Promise<void>>();
  const signInErrors = ref<{ code: string; description: string }[]>();
  const resetErrors = vi.fn(() => {
    signInErrors.value = [];
  });

  return {
    __mockSignMeInState: { signIn, signInErrors, resetErrors },
    useSignMeIn: () => ({ signIn, errors: signInErrors, resetErrors }),
  };
});

vi.mock("@/core/globals", () => ({
  globals: { storeId: "store-1" },
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("@/core/utilities", () => ({
  Logger: {
    error: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

vi.mock("@/core/api/common", async () => {
  const { ref: refFn } = await import("vue");

  type FetchResultType = {
    data: { value: unknown };
    error: { value: unknown };
  };

  const fetchResult: FetchResultType = {
    data: refFn<unknown>(undefined),
    error: refFn<unknown>(undefined),
  };

  const useFetch = vi.fn();
  const errorHandler = vi.fn();

  return {
    __mockFetchState: { useFetch, fetchResult, errorHandler },
    useFetch,
    errorHandler,
    toServerError: () => "unhandled",
    HttpError: { BAD_REQUEST: 400 },
  };
});

type IdentityErrorMockType = { code: string; description: string };

type AuthMockStateType = {
  otpSignIn: ReturnType<typeof vi.fn>;
  authErrors: { value: IdentityErrorMockType[] | undefined };
  lockoutSecondsRemaining: { value: number | undefined };
  revokeTokens: ReturnType<typeof vi.fn>;
};

type AnalyticsMockStateType = {
  analytics: ReturnType<typeof vi.fn>;
};

type SignMeInMockStateType = {
  signIn: ReturnType<typeof vi.fn>;
  signInErrors: { value: IdentityErrorMockType[] | undefined };
  resetErrors: ReturnType<typeof vi.fn>;
};

type FetchMockStateType = {
  useFetch: ReturnType<typeof vi.fn>;
  errorHandler: ReturnType<typeof vi.fn>;
  fetchResult: {
    data: { value: unknown };
    error: { value: unknown };
  };
};

async function getAuthState(): Promise<AuthMockStateType> {
  const mod = (await import("@/core/composables")) as unknown as { __mockAuthState: AuthMockStateType };
  return mod.__mockAuthState;
}

async function getAnalyticsState(): Promise<AnalyticsMockStateType> {
  const mod = (await import("@/core/composables")) as unknown as { __mockAnalyticsState: AnalyticsMockStateType };
  return mod.__mockAnalyticsState;
}

async function getSignMeInState(): Promise<SignMeInMockStateType> {
  const mod = (await import("@/shared/account/composables")) as unknown as {
    __mockSignMeInState: SignMeInMockStateType;
  };
  return mod.__mockSignMeInState;
}

async function getFetchState(): Promise<FetchMockStateType> {
  const mod = (await import("@/core/api/common")) as unknown as { __mockFetchState: FetchMockStateType };
  return mod.__mockFetchState;
}

async function importComposable() {
  return import("./useOtpSignIn");
}

describe("useOtpSignIn", () => {
  let postedUrl: string | undefined;
  let postedBody: unknown;

  beforeEach(async () => {
    postedUrl = undefined;
    postedBody = undefined;

    const auth = await getAuthState();
    auth.otpSignIn.mockReset();
    auth.revokeTokens.mockReset();
    auth.otpSignIn.mockResolvedValue(undefined);
    auth.authErrors.value = undefined;
    auth.lockoutSecondsRemaining.value = undefined;

    const signMeIn = await getSignMeInState();
    signMeIn.signIn.mockReset();
    signMeIn.signIn.mockResolvedValue(undefined);
    signMeIn.signInErrors.value = undefined;
    signMeIn.resetErrors.mockClear();

    const analyticsState = await getAnalyticsState();
    analyticsState.analytics.mockReset();

    const fetchState = await getFetchState();
    fetchState.useFetch.mockReset();
    fetchState.useFetch.mockImplementation((url: string) => {
      postedUrl = url;
      return {
        post: (body: unknown) => {
          postedBody = body;
          return {
            json: () => Promise.resolve(fetchState.fetchResult),
          };
        },
      };
    });
    fetchState.fetchResult.data.value = undefined;
    fetchState.fetchResult.error.value = undefined;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("requestCode posts the email and storeId to /api/otp/request and returns the response", async () => {
    const fetchState = await getFetchState();
    fetchState.fetchResult.data.value = { succeeded: true, maskedEmail: "b•••r@acme.com" };

    const { useOtpSignIn } = await importComposable();
    const { requestCode, loading } = useOtpSignIn();

    const result = await requestCode("buyer@acme.com");

    expect(postedUrl).toBe("/api/otp/request");
    expect(postedBody).toEqual({ email: "buyer@acme.com", storeId: "store-1" });
    expect(result).toEqual({ succeeded: true, maskedEmail: "b•••r@acme.com" });
    expect(loading.value).toBe(false);
  });

  it("requestCode clears errors left over from a previous verifyCode attempt", async () => {
    const signMeIn = await getSignMeInState();
    signMeIn.signInErrors.value = [{ code: "invalid_code", description: "The code is invalid or has expired." }];

    const fetchState = await getFetchState();
    fetchState.fetchResult.data.value = { succeeded: true, maskedEmail: "b•••r@acme.com" };

    const { useOtpSignIn } = await importComposable();
    const { requestCode } = useOtpSignIn();

    await requestCode("buyer@acme.com");

    expect(signMeIn.resetErrors).toHaveBeenCalled();
  });

  it("requestCode resolves to undefined when the request fails (useFetch never rejects)", async () => {
    const fetchState = await getFetchState();
    fetchState.fetchResult.data.value = null;
    fetchState.fetchResult.error.value = new Error("network error");

    const { useOtpSignIn } = await importComposable();
    const { requestCode, loading } = useOtpSignIn();

    const result = await requestCode("buyer@acme.com");

    expect(result).toBeUndefined();
    expect(loading.value).toBe(false);
  });

  it("requestCode leaves a 400 to the form and reports any other failure globally", async () => {
    const fetchState = await getFetchState();
    let onFetchError: ((context: { response: { status: number } | null; error: unknown }) => unknown) | undefined;
    fetchState.useFetch.mockImplementation(
      (_url: string, _init: RequestInit, options: { onFetchError: typeof onFetchError }) => {
        onFetchError = options.onFetchError;
        return { post: () => ({ json: () => Promise.resolve(fetchState.fetchResult) }) };
      },
    );

    const { useOtpSignIn } = await importComposable();
    await useOtpSignIn().requestCode("buyer@acme.com");

    onFetchError?.({ response: { status: 400 }, error: "Bad Request" });
    expect(fetchState.errorHandler).not.toHaveBeenCalled();

    onFetchError?.({ response: { status: 500 }, error: "Internal Server Error" });
    expect(fetchState.errorHandler).toHaveBeenCalledOnce();
  });

  it("resets loading if the fetch call itself throws synchronously", async () => {
    const fetchState = await getFetchState();
    fetchState.useFetch.mockImplementation(() => ({
      post: () => ({
        json: () => Promise.reject(new Error("unexpected failure")),
      }),
    }));

    const { useOtpSignIn } = await importComposable();
    const { requestCode, loading } = useOtpSignIn();

    await expect(requestCode("buyer@acme.com")).rejects.toThrow("unexpected failure");
    expect(loading.value).toBe(false);
  });

  it("verifyCode completes sign-in and reports success when there is no error", async () => {
    const auth = await getAuthState();
    const signMeIn = await getSignMeInState();
    const { analytics } = await getAnalyticsState();

    const { useOtpSignIn } = await importComposable();
    const { verifyCode } = useOtpSignIn();

    const result = await verifyCode("buyer@acme.com", "123456");

    expect(auth.otpSignIn).toHaveBeenCalledTimes(1);
    expect(auth.otpSignIn).toHaveBeenCalledWith({
      email: "buyer@acme.com",
      code: "123456",
      storeId: "store-1",
    });
    expect(signMeIn.signIn).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ succeeded: true });
    expect(analytics).toHaveBeenCalledWith("login", "otp", { success: true });
  });

  it("verifyCode discards the tokens when the sign-in can't be completed after the code is accepted", async () => {
    const auth = await getAuthState();
    const signMeIn = await getSignMeInState();
    signMeIn.signIn.mockRejectedValue(new Error("me query failed"));

    const { useOtpSignIn } = await importComposable();
    const { verifyCode } = useOtpSignIn();

    const result = await verifyCode("buyer@acme.com", "123456");

    expect(auth.revokeTokens).toHaveBeenCalledOnce();
    expect(result).toEqual({
      succeeded: false,
      error: { description: "common.messages.something_went_wrong" },
      tokensDiscarded: true,
    });
  });

  it("verifyCode returns the error with the seconds remaining when the token exchange reports a lockout", async () => {
    const auth = await getAuthState();
    auth.authErrors.value = [{ code: "user_is_temporary_locked_out", description: "Too many attempts" }];
    auth.lockoutSecondsRemaining.value = 245;

    const signMeIn = await getSignMeInState();
    const { analytics } = await getAnalyticsState();

    const { useOtpSignIn } = await importComposable();
    const { verifyCode } = useOtpSignIn();

    const result = await verifyCode("buyer@acme.com", "123456");

    expect(result).toEqual({
      succeeded: false,
      error: { code: "user_is_temporary_locked_out", description: "Too many attempts" },
      lockoutSecondsRemaining: 245,
    });

    expect(signMeIn.signIn).not.toHaveBeenCalled();
    expect(analytics).toHaveBeenCalledWith("login", "otp", { success: false, errors: "user_is_temporary_locked_out" });
  });

  it("verifyCode returns the token exchange error", async () => {
    const auth = await getAuthState();
    auth.authErrors.value = [{ code: "invalid_code", description: "The code is invalid or has expired." }];

    const signMeIn = await getSignMeInState();

    const { useOtpSignIn } = await importComposable();
    const { verifyCode } = useOtpSignIn();

    const result = await verifyCode("buyer@acme.com", "000000");

    expect(result).toEqual({
      succeeded: false,
      error: { code: "invalid_code", description: "The code is invalid or has expired." },
    });

    expect(signMeIn.signIn).not.toHaveBeenCalled();
  });

  it("verifyCode returns sign_in_not_allowed for the form to show instead of leaving the page", async () => {
    const auth = await getAuthState();
    auth.authErrors.value = [{ code: "sign_in_not_allowed", description: "Sign-in not allowed" }];

    const signMeIn = await getSignMeInState();

    const { useOtpSignIn } = await importComposable();
    const { verifyCode } = useOtpSignIn();

    const originalLocation = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { href: "" } });

    const result = await verifyCode("buyer@acme.com", "123456");
    const { href } = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: originalLocation });

    expect(href).toBe("");
    expect(result).toEqual({
      succeeded: false,
      error: { code: "sign_in_not_allowed", description: "Sign-in not allowed" },
    });
    expect(signMeIn.signIn).not.toHaveBeenCalled();
  });

  it("verifyCode still returns the token exchange error when getToken(true) rejects on the 400 response", async () => {
    // otpSignIn -> getToken(true) rejects on any non-2xx /connect/token response (same as the
    // password grant's authorize()), even though the error body already populated authErrors.
    const auth = await getAuthState();
    auth.authErrors.value = [{ code: "invalid_code", description: "The code is invalid or has expired." }];
    auth.otpSignIn.mockRejectedValue(new Error("Request failed with status code 400"));

    const signMeIn = await getSignMeInState();

    const { useOtpSignIn } = await importComposable();
    const { verifyCode } = useOtpSignIn();

    const result = await verifyCode("buyer@acme.com", "000000");

    expect(result).toEqual({
      succeeded: false,
      error: { code: "invalid_code", description: "The code is invalid or has expired." },
    });

    expect(signMeIn.signIn).not.toHaveBeenCalled();
  });

  it("verifyCode logs and reports failure when the token exchange throws", async () => {
    const auth = await getAuthState();
    auth.otpSignIn.mockRejectedValue(new Error("token exchange failed"));

    const signMeIn = await getSignMeInState();
    const { Logger } = await import("@/core/utilities");
    const { analytics } = await getAnalyticsState();
    const { useOtpSignIn } = await importComposable();
    const { verifyCode } = useOtpSignIn();

    const result = await verifyCode("buyer@acme.com", "123456");

    expect(result).toBeUndefined();
    expect(signMeIn.signIn).not.toHaveBeenCalled();
    expect(Logger.error).toHaveBeenCalled();
    expect(analytics).toHaveBeenCalledWith("login", "otp", { success: false, errors: "token exchange failed" });
  });

  it("handleError emits disabled when OTP is disabled", async () => {
    const signMeIn = await getSignMeInState();
    const emit = vi.fn();

    const { useOtpSignIn } = await importComposable();
    useOtpSignIn().handleError({ succeeded: false, error: { code: "otp_disabled" } }, emit);

    expect(emit).toHaveBeenCalledWith("disabled");
    expect(signMeIn.signInErrors.value).toBeUndefined();
  });

  it.each(["user_is_locked_out", "user_is_temporary_locked_out"])(
    "handleError emits locked with the remaining seconds for %s",
    async (code) => {
      const signMeIn = await getSignMeInState();
      const emit = vi.fn();
      const error = { code, description: "Locked." };

      const { useOtpSignIn } = await importComposable();
      useOtpSignIn().handleError({ succeeded: false, error, lockoutSecondsRemaining: 42 }, emit);

      expect(emit).toHaveBeenCalledWith("locked", error, 42);
      expect(signMeIn.signInErrors.value).toBeUndefined();
    },
  );

  it("handleError shows any other error in the sign-in alert", async () => {
    const signMeIn = await getSignMeInState();
    const emit = vi.fn();
    const error = { code: "invalid_code", description: "Wrong code." };

    const { useOtpSignIn } = await importComposable();
    useOtpSignIn().handleError({ succeeded: false, error }, emit);

    expect(signMeIn.signInErrors.value).toEqual([error]);
    expect(emit).not.toHaveBeenCalled();
  });

  it("handleError shows a generic error when there is no response", async () => {
    const signMeIn = await getSignMeInState();
    const emit = vi.fn();

    const { useOtpSignIn } = await importComposable();
    useOtpSignIn().handleError(undefined, emit);

    expect(signMeIn.signInErrors.value).toEqual([{ description: "common.messages.something_went_wrong" }]);
    expect(emit).not.toHaveBeenCalled();
  });
});
