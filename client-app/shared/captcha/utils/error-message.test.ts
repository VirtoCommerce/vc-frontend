import { describe, expect, it } from "vitest";
import { getCaptchaErrorMessageKey } from "./error-message";

const refusal = (code: string) => ({ graphQLErrors: [{ extensions: { code } }] });

describe("getCaptchaErrorMessageKey", () => {
  it.each([
    ["CAPTCHA_REQUIRED", "common.messages.captcha_failed"],
    ["CAPTCHA_INVALID", "common.messages.captcha_failed"],
    ["CAPTCHA_UNAVAILABLE", "common.messages.captcha_unavailable"],
  ])("maps %s to %s", (code, key) => {
    expect(getCaptchaErrorMessageKey(refusal(code))).toBe(key);
  });

  it("leaves other errors to the form", () => {
    expect(getCaptchaErrorMessageKey(refusal("Forbidden"))).toBeUndefined();
    expect(getCaptchaErrorMessageKey(new Error("network"))).toBeUndefined();
  });
});
