import { setCaptchaChallengeHandler } from "@/core/captcha";
import { useModal } from "@/shared/modal";
import CaptchaModal from "./components/captcha-modal.vue";
import type { CaptchaChallengeType } from "@/core/captcha";

/**
 * Shows the captcha check in a dialog whenever the backend asks for one. reCAPTCHA v3 needs no dialog of the user, but its
 * token still comes through the same dialog, which closes by itself as soon as the token is there.
 */
export function installCaptchaChallengeHandler(): void {
  const { openModal } = useModal();

  setCaptchaChallengeHandler(
    (challenge: CaptchaChallengeType, signal?: AbortSignal) =>
      new Promise<string | null>((resolve) => {
        const close = openModal({
          component: CaptchaModal,
          props: {
            challenge,
            onPassed: (token: string) => resolve(token),
            onDismissed: () => resolve(null),
          },
        });

        // The request that asked for the check is gone: close the check instead of leaving it for the next page
        signal?.addEventListener(
          "abort",
          () => {
            close();
            resolve(null);
          },
          { once: true },
        );
      }),
  );
}

export { default as CaptchaModal } from "./components/captcha-modal.vue";
export { default as CaptchaWidget } from "./components/captcha-widget.vue";
export { getCaptchaErrorMessageKey } from "./utils/error-message";
