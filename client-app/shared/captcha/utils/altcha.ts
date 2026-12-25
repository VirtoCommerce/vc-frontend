// The build without inlined workers and styles: both come as files of our own origin, which a strict CSP can allow
import "altcha/external";
import "altcha/altcha.css";
import "altcha/i18n/all";
import Pbkdf2Worker from "altcha/workers/pbkdf2?worker";
import type { CaptchaChallengeType } from "@/core/captcha";

const CHALLENGE_URL = "/api/captcha/altcha/challenge";

type OptionsType = {
  onToken: (token: string) => void;
  onExpired: () => void;
  onError: () => void;
  language?: string;
  theme?: "light" | "dark";
};

// The algorithm of the tasks our backend issues
globalThis.$altcha.algorithms.set("PBKDF2/SHA-256", () => new Pbkdf2Worker());

/**
 * Renders the ALTCHA widget, which asks our own backend for a task and solves it at once, without a click.
 * No request leaves for a third party.
 */
export function renderAltchaWidget(
  container: HTMLElement,
  challenge: CaptchaChallengeType,
  options: OptionsType,
): { dispose: () => void } {
  if (!globalThis.isSecureContext) {
    throw new Error("ALTCHA needs HTTPS: the browser gives no crypto.subtle to a page opened over HTTP");
  }

  const query = new URLSearchParams({ operation: challenge.action ?? "", siteKey: challenge.siteKey });
  const language = options.language ?? "en";
  const widget = document.createElement("altcha-widget");

  widget.setAttribute("auto", "onload");
  // The browser runs WebCrypto in one queue: by default the widget starts a worker per core, which is slower than two
  widget.setAttribute("workers", "2");
  widget.setAttribute("challenge", `${CHALLENGE_URL}?${query.toString()}`);
  // The widget has Norwegian under its newer code
  widget.setAttribute("language", language === "no" ? "nb" : language);
  widget.setAttribute("configuration", JSON.stringify({ humanInteractionSignature: false }));
  // The widget's colors follow the color scheme of its element
  widget.style.colorScheme = options.theme ?? "light";

  widget.addEventListener("verified", (event) => {
    options.onToken((event as CustomEvent<{ payload: string }>).detail.payload);
  });
  widget.addEventListener("statechange", (event) => {
    if ((event as CustomEvent<{ state: string }>).detail.state === "error") {
      options.onError();
    }
  });
  widget.addEventListener("expired", options.onExpired);

  container.append(widget);

  return { dispose: () => widget.remove() };
}
