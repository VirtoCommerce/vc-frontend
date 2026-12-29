import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import type { Ref } from "vue";

const tokenParams: { value?: Ref<URLSearchParams | undefined> } = {};
const tokenResponse = ref<unknown>(null);
const executeTokenRequest = vi.fn().mockResolvedValue(undefined);
const isFetching = ref(false);
const emit = vi.fn();

function tokenRequest() {
  return { data: tokenResponse, execute: executeTokenRequest, isFetching };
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

vi.mock("@/core/globals", () => ({
  globals: { storeId: "store-1" },
}));

vi.mock("@/shared/broadcast", () => ({
  useBroadcast: () => ({ emit }),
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
    isFetching.value = false;
    emit.mockClear();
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

  describe("refresh", () => {
    it.each([
      "invalid_organization_id",
      "user_is_locked_in_organization",
      "user_invitation_pending_in_organization",
      "user_is_rejected_in_organization",
      "user_is_removed_from_organization",
    ])("keeps the session when the switch to an organization is refused with %s", async (errorCode) => {
      // Arrange
      tokenResponse.value = { errors: [{ code: errorCode }] };
      executeTokenRequest.mockRejectedValueOnce(new Error("Bad Request"));
      const { refresh, setAccessToken, setRefreshToken, headers, errors } = await getUseAuth();
      setAccessToken("access-1");
      setRefreshToken("refresh-1");

      // Act
      await refresh("org-b");

      // Assert
      expect(headers.value).toEqual({ Authorization: "Bearer access-1" });
      expect(errors.value).toEqual([{ code: errorCode }]);
      expect(emit).not.toHaveBeenCalled();
    });

    it("keeps the session when the token is refreshed during a refused switch", async () => {
      // Arrange
      let refuseSwitch!: (reason: Error) => void;

      const switchRequest = new Promise((_resolve, reject) => {
        refuseSwitch = reject;
      });

      tokenResponse.value = { errors: [{ code: "invalid_organization_id" }] };
      executeTokenRequest.mockReturnValueOnce(switchRequest);
      const { refresh, setAccessToken, setRefreshToken, headers } = await getUseAuth();
      setAccessToken("access-1");
      setRefreshToken("refresh-1");

      // Act
      const switching = refresh("org-b");
      isFetching.value = true;
      const refreshing = refresh();
      refuseSwitch(new Error("Bad Request"));
      await Promise.all([switching, refreshing]);

      // Assert
      expect(headers.value).toEqual({ Authorization: "Bearer access-1" });
      expect(emit).not.toHaveBeenCalled();
    });

    it.each([
      ["the token is refreshed without a switch", undefined, { errors: [{ code: "invalid_organization_id" }] }],
      ["the token is invalid", "org-b", { errors: [{ code: "token_invalid" }] }],
      ["the response has no error codes", "org-b", { error: "invalid_grant" }],
      ["there is no response", "org-b", null],
    ])("ends the session when %s", async (_case, organizationId, response) => {
      // Arrange
      tokenResponse.value = response;
      executeTokenRequest.mockRejectedValueOnce(new Error("Bad Request"));
      const { refresh, setAccessToken, setRefreshToken, headers } = await getUseAuth();
      setAccessToken("access-1");
      setRefreshToken("refresh-1");

      // Act
      await refresh(organizationId);

      // Assert
      expect(headers.value).toEqual({});
      expect(emit).toHaveBeenCalledWith("unauthorized-error", undefined, "current");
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
