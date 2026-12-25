import { afterEach, describe, expect, it, vi } from "vitest";
import { renderCaptchaWidget } from "./providers";

vi.mock("./load-script", () => ({ loadScript: vi.fn().mockResolvedValue(undefined) }));

const callbacks = { onToken: vi.fn(), onExpired: vi.fn(), onError: vi.fn() };

describe("renderCaptchaWidget", () => {
  afterEach(() => {
    delete window.turnstile;
    delete window.hcaptcha;
  });

  it.each([
    ["Turnstile", "turnstile", "dark"],
    ["Turnstile", "turnstile", "light"],
    ["HCaptcha", "hcaptcha", "dark"],
    ["HCaptcha", "hcaptcha", "light"],
  ] as const)("renders %s (%s) in the storefront's %s theme", async (provider, api, theme) => {
    const render = vi.fn().mockReturnValue("id");
    window[api] = { render };

    await renderCaptchaWidget(document.createElement("div"), { provider, siteKey: "key" }, { ...callbacks, theme });

    expect(render).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ theme }));
  });
});
