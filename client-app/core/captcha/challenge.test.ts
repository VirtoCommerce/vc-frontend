import { afterEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@/core/utilities";
import {
  getCaptchaChallenge,
  getCaptchaErrorCode,
  isCaptchaError,
  requestCaptchaToken,
  setCaptchaChallengeHandler,
} from "./challenge";

const extensions = {
  code: "CAPTCHA_INVALID",
  captcha: { provider: "Turnstile", siteKey: "key", action: "sign_in_password" },
};

afterEach(() => setCaptchaChallengeHandler(undefined));

describe("captcha challenge", () => {
  it("reads the challenge from GraphQL errors", () => {
    expect(getCaptchaChallenge([{ extensions: { code: "OTHER" } }, { extensions }])).toEqual({
      ...extensions.captcha,
      code: "CAPTCHA_INVALID",
    });
    expect(getCaptchaChallenge([{ extensions: { code: "OTHER" } }])).toBeUndefined();
  });

  it("recognises a captcha refusal in an Apollo network error and in a wrapped error", () => {
    const apolloError = { networkError: { result: { errors: [{ extensions }] } } };

    expect(isCaptchaError(apolloError)).toBe(true);
    expect(isCaptchaError({ cause: apolloError })).toBe(true);
    expect(getCaptchaErrorCode({ graphQLErrors: [{ extensions: { code: "captcha_unavailable" } }] })).toBe(
      "CAPTCHA_UNAVAILABLE",
    );
    expect(isCaptchaError(new Error("other"))).toBe(false);
  });

  it("returns null without a handler or a site key", async () => {
    expect(await requestCaptchaToken({ provider: "Turnstile", siteKey: "key" })).toBeNull();

    setCaptchaChallengeHandler(vi.fn().mockResolvedValue("token"));
    expect(await requestCaptchaToken({ provider: "Turnstile", siteKey: "" })).toBeNull();
  });

  it("asks one check at a time", async () => {
    const order: string[] = [];
    setCaptchaChallengeHandler(async ({ action }) => {
      order.push(`start ${action}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
      order.push(`end ${action}`);
      return action ?? null;
    });

    const tokens = await Promise.all([
      requestCaptchaToken({ provider: "Simulator", siteKey: "simulator", action: "a" }),
      requestCaptchaToken({ provider: "Simulator", siteKey: "simulator", action: "b" }),
    ]);

    expect(tokens).toEqual(["a", "b"]);
    expect(order).toEqual(["start a", "end a", "start b", "end b"]);
  });

  it("logs a handler that throws and refuses the request, and the next check still runs", async () => {
    const logged = vi.spyOn(Logger, "error").mockImplementation(() => undefined);
    const failure = new Error("dialog failed");
    setCaptchaChallengeHandler(() => Promise.reject(failure));

    await expect(requestCaptchaToken(extensions.captcha)).resolves.toBeNull();
    expect(logged).toHaveBeenCalledWith("requestCaptchaToken", failure);

    setCaptchaChallengeHandler(() => Promise.resolve("token"));
    await expect(requestCaptchaToken(extensions.captcha)).resolves.toBe("token");
    logged.mockRestore();
  });
});
