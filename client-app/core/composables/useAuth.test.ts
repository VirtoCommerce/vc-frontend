import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import type { Ref } from "vue";

const tokenParams: { value?: Ref<URLSearchParams | undefined> } = {};
const tokenResponse = ref<unknown>(null);
const executeToken = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
const requestCaptchaToken = vi.fn<(challenge: unknown) => Promise<string | null>>();

function tokenRequest() {
  return { data: tokenResponse, execute: executeToken, isFetching: ref(false) };
}

vi.mock("@/core/api/common", () => ({
  useFetch: () => ({
    post: (params: Ref<URLSearchParams | undefined>) => {
      tokenParams.value = params;
      return { json: tokenRequest };
    },
  }),
}));

vi.mock("@/core/api/common/utils", () => ({
  errorHandler: vi.fn(),
  toServerError: vi.fn(),
}));

vi.mock("@/core/captcha", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requestCaptchaToken: (challenge: unknown) => requestCaptchaToken(challenge),
}));

vi.mock("@/core/globals", () => ({
  globals: { storeId: "store-1" },
}));

vi.mock("@/shared/broadcast", () => ({
  useBroadcast: () => ({ emit: vi.fn() }),
  TabsType: { CURRENT: "current" },
  unauthorizedErrorEvent: "unauthorized-error",
  userBeforeUnauthorizeEvent: "user-before-unauthorize",
}));

async function getUseAuth() {
  const { useAuth } = await import("./useAuth");
  return useAuth();
}

describe("useAuth", () => {
  afterEach(() => {
    localStorage.clear();
    tokenResponse.value = null;
    executeToken.mockReset().mockResolvedValue(undefined);
    requestCaptchaToken.mockReset();
  });

  describe("authorize", () => {
    it("requests a token with the password grant", async () => {
      const { authorize } = await getUseAuth();

      await authorize("buyer@acme.com", "secret");

      expect(Object.fromEntries(tokenParams.value!.value!)).toEqual({
        grant_type: "password",
        scope: "offline_access",
        storeId: "store-1",
        username: "buyer@acme.com",
        password: "secret",
      });
    });

    it("signs in to the organization last selected for this user name", async () => {
      localStorage.setItem("organization-id-buyer@acme.com", "org-b");
      const { authorize } = await getUseAuth();

      await authorize("buyer@acme.com", "secret");

      expect(tokenParams.value!.value!.get("organization_id")).toBe("org-b");
    });
  });

  describe("captcha", () => {
    const challenge = { code: "CAPTCHA_REQUIRED", provider: "Turnstile", siteKey: "site", action: "sign_in_password" };
    const refusal = { errors: [{ code: "CAPTCHA_REQUIRED" }], captcha: challenge };

    function refuseOnce() {
      executeToken.mockImplementationOnce(() => {
        tokenResponse.value = refusal;
        return Promise.reject(new Error("Bad Request"));
      });
    }

    it("shows the check and repeats the sign-in once with the token", async () => {
      refuseOnce();
      const { authorize, errors } = await getUseAuth();
      requestCaptchaToken.mockImplementationOnce(() => {
        // the form must not show the refusal while the check is open
        expect(errors.value).toBeUndefined();
        return Promise.resolve("solved");
      });

      await authorize("buyer@acme.com", "secret");

      expect(requestCaptchaToken).toHaveBeenCalledExactlyOnceWith(challenge);
      expect(executeToken).toHaveBeenCalledTimes(2);
      expect(Object.fromEntries(tokenParams.value!.value!)).toMatchObject({
        grant_type: "password",
        username: "buyer@acme.com",
        password: "secret",
        captcha_token: "solved",
      });
    });

    it("leaves the refusal in errors when the check is closed", async () => {
      refuseOnce();
      requestCaptchaToken.mockResolvedValueOnce(null);
      const { authorize, errors } = await getUseAuth();

      await expect(authorize("buyer@acme.com", "secret")).rejects.toThrow("Bad Request");

      expect(executeToken).toHaveBeenCalledTimes(1);
      expect(errors.value).toEqual(refusal.errors);
    });

    it("does not ask again when the repeated sign-in is refused too", async () => {
      refuseOnce();
      refuseOnce();
      requestCaptchaToken.mockResolvedValue("solved");
      const { authorize } = await getUseAuth();

      await expect(authorize("buyer@acme.com", "secret")).rejects.toThrow("Bad Request");

      expect(requestCaptchaToken).toHaveBeenCalledTimes(1);
      expect(executeToken).toHaveBeenCalledTimes(2);
    });

    it("does not show the check for a wrong password", async () => {
      executeToken.mockRejectedValueOnce(new Error("Bad Request"));
      const { authorize } = await getUseAuth();

      await expect(authorize("buyer@acme.com", "wrong")).rejects.toThrow("Bad Request");

      expect(requestCaptchaToken).not.toHaveBeenCalled();
    });
  });

  describe("otpSignIn", () => {
    it("requests a token with the otp_email grant", async () => {
      const { otpSignIn } = await getUseAuth();

      await otpSignIn({ email: "buyer@acme.com", code: "123456", storeId: "store-1" });

      expect(Object.fromEntries(tokenParams.value!.value!)).toEqual({
        grant_type: "otp_email",
        scope: "offline_access",
        storeId: "store-1",
        email: "buyer@acme.com",
        code: "123456",
      });
    });

    it("signs in to the organization last selected for this email", async () => {
      localStorage.setItem("organization-id-buyer@acme.com", "org-b");
      const { otpSignIn } = await getUseAuth();

      await otpSignIn({ email: "buyer@acme.com", code: "123456", storeId: "store-1" });

      expect(tokenParams.value!.value!.get("organization_id")).toBe("org-b");
    });
  });

  describe("mfaSignIn", () => {
    it("requests a token with the mfa grant", async () => {
      const { mfaSignIn } = await getUseAuth();

      await mfaSignIn({ email: "buyer@acme.com", twoFactorToken: "token-1", code: "123456", storeId: "store-1" });

      expect(Object.fromEntries(tokenParams.value!.value!)).toEqual({
        grant_type: "mfa",
        scope: "offline_access",
        storeId: "store-1",
        two_factor_token: "token-1",
        code: "123456",
      });
    });

    it("signs in to the organization last selected for this email", async () => {
      localStorage.setItem("organization-id-buyer@acme.com", "org-b");
      const { mfaSignIn } = await getUseAuth();

      await mfaSignIn({ email: "buyer@acme.com", twoFactorToken: "token-1", code: "123456", storeId: "store-1" });

      expect(tokenParams.value!.value!.get("organization_id")).toBe("org-b");
    });
  });

  describe("twoFactorChallenge", () => {
    it("returns the second factor challenge when the password sign-in requires it", async () => {
      tokenResponse.value = {
        errors: [{ code: "two_factor_required" }],
        twoFactorToken: "token-1",
        provider: "Email",
        providers: [{ name: "Email", destination: "b•••r@acme.com" }],
      };
      const { twoFactorChallenge } = await getUseAuth();

      expect(twoFactorChallenge.value).toEqual({
        twoFactorToken: "token-1",
        provider: "Email",
        providers: [{ name: "Email", destination: "b•••r@acme.com" }],
      });
    });

    it.each([
      ["another error", { errors: [{ code: "login_failed" }], twoFactorToken: "token-1" }],
      ["no token", { errors: [{ code: "two_factor_required" }] }],
      ["no response", null],
    ])("returns nothing for %s", async (_case, response) => {
      tokenResponse.value = response;
      const { twoFactorChallenge } = await getUseAuth();

      expect(twoFactorChallenge.value).toBeUndefined();
    });
  });
});
