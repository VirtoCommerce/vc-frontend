import { loadScript } from "./load-script";
import type { CaptchaChallengeType } from "@/core/captcha";

type WidgetCallbacksType = {
  onToken: (token: string) => void;
  onExpired: () => void;
  onError: () => void;
};

type RenderOptionsType = WidgetCallbacksType & { language?: string; theme?: "light" | "dark" };

type ExplicitWidgetApiType = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string | number;
  remove?: (id: string | number) => void;
};

type RecaptchaApiType = {
  ready: (callback: () => void) => void;
  execute: (siteKey: string, options: { action?: string }) => Promise<string>;
};

declare global {
  interface Window {
    turnstile?: ExplicitWidgetApiType;
    hcaptcha?: ExplicitWidgetApiType;
    grecaptcha?: RecaptchaApiType;
  }
}

/** A rendered widget: `dispose` removes it from the page. */
export type CaptchaWidgetHandleType = { dispose: () => void };

/**
 * Renders the provider's widget into the container, or for invisible providers (reCAPTCHA v3) gets a token without any.
 * Only the provider the backend named is loaded, and only when a check is actually needed.
 */
export async function renderCaptchaWidget(
  container: HTMLElement,
  challenge: CaptchaChallengeType,
  options: RenderOptionsType,
): Promise<CaptchaWidgetHandleType> {
  const callbacks = {
    callback: options.onToken,
    "expired-callback": options.onExpired,
    "error-callback": options.onError,
  };

  switch (challenge.provider) {
    case "Turnstile": {
      await loadScript("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit");
      const id = window.turnstile!.render(container, {
        sitekey: challenge.siteKey,
        action: challenge.action,
        theme: options.theme,
        size: "flexible",
        language: options.language ?? "auto",
        ...callbacks,
      });
      return { dispose: () => window.turnstile?.remove?.(id) };
    }

    case "HCaptcha": {
      // One script for every language: the language goes to the widget, not to the script address
      await loadScript("https://js.hcaptcha.com/1/api.js?render=explicit");
      const id = window.hcaptcha!.render(container, {
        sitekey: challenge.siteKey,
        hl: options.language ?? "en",
        theme: options.theme,
        ...callbacks,
      });
      return { dispose: () => window.hcaptcha?.remove?.(id) };
    }

    case "ReCaptchaV3": {
      await loadScript(`https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(challenge.siteKey)}`);
      const grecaptcha = window.grecaptcha!;
      await new Promise<void>((resolve) => grecaptcha.ready(resolve));
      options.onToken(await grecaptcha.execute(challenge.siteKey, { action: challenge.action }));
      return { dispose: () => undefined };
    }

    case "Altcha": {
      // Part of our own build, loaded only when this provider is used
      const { renderAltchaWidget } = await import("./altcha");
      return renderAltchaWidget(container, challenge, options);
    }

    default:
      throw new Error(`Unknown captcha provider: ${challenge.provider}`);
  }
}
