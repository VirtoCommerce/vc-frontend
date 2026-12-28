import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderCaptchaWidget } from "./providers";

const { algorithms } = vi.hoisted(() => {
  const map = new Map<string, () => unknown>();
  vi.stubGlobal("$altcha", { algorithms: map });
  return { algorithms: map };
});

vi.mock("altcha/external", () => ({}));
vi.mock("altcha/altcha.css", () => ({}));
vi.mock("altcha/i18n/all", () => ({}));
vi.mock("altcha/workers/pbkdf2?worker", () => ({ default: class {} }));

const challenge = { provider: "Altcha", siteKey: "altcha:B2B-store", action: "requestRegistration" } as const;

describe("the ALTCHA widget", () => {
  const callbacks = { onToken: vi.fn(), onExpired: vi.fn(), onError: vi.fn() };
  let container: HTMLElement;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("isSecureContext", true);
    container = document.createElement("div");
  });

  afterEach(() => {
    vi.stubGlobal("isSecureContext", undefined);
  });

  it("asks our own backend for a task of this operation and store", async () => {
    await renderCaptchaWidget(container, challenge, { ...callbacks, language: "de", theme: "dark" });

    const widget = container.querySelector("altcha-widget")!;
    const url = new URL(widget.getAttribute("challenge")!, "https://store.test");

    expect(url.origin).toBe("https://store.test");
    expect(url.pathname).toBe("/api/captcha/altcha/challenge");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      operation: "requestRegistration",
      siteKey: "altcha:B2B-store",
    });
    expect(widget.getAttribute("auto")).toBe("onload");
    expect(widget.getAttribute("language")).toBe("de");
    expect((widget as HTMLElement).style.colorScheme).toBe("dark");
    expect(algorithms.has("PBKDF2/SHA-256")).toBe(true);
  });

  it("shows Norwegian texts under the code the widget knows", async () => {
    await renderCaptchaWidget(container, challenge, { ...callbacks, language: "no" });

    expect(container.querySelector("altcha-widget")!.getAttribute("language")).toBe("nb");
  });

  it("passes on the token, the expiry and only the error state", async () => {
    await renderCaptchaWidget(container, challenge, callbacks);
    const widget = container.querySelector("altcha-widget")!;

    widget.dispatchEvent(new CustomEvent("statechange", { detail: { state: "verifying" } }));
    expect(callbacks.onError).not.toHaveBeenCalled();

    widget.dispatchEvent(new CustomEvent("verified", { detail: { payload: "token" } }));
    widget.dispatchEvent(new CustomEvent("expired"));
    widget.dispatchEvent(new CustomEvent("statechange", { detail: { state: "error" } }));

    expect(callbacks.onToken).toHaveBeenCalledExactlyOnceWith("token");
    expect(callbacks.onExpired).toHaveBeenCalledOnce();
    expect(callbacks.onError).toHaveBeenCalledOnce();
  });

  it("is removed on dispose", async () => {
    const { dispose } = await renderCaptchaWidget(container, challenge, callbacks);

    dispose();

    expect(container.childElementCount).toBe(0);
  });

  it("fails at once on a page opened over HTTP, where the browser cannot solve the task", async () => {
    vi.stubGlobal("isSecureContext", false);

    await expect(renderCaptchaWidget(container, challenge, callbacks)).rejects.toThrow("HTTPS");
  });
});
