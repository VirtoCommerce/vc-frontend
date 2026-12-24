import { Logger } from "@/core/utilities";
import { CaptchaErrorCode } from "./constants";
import type { CaptchaChallengeHandlerType, CaptchaChallengeType } from "./types";

let challengeHandler: CaptchaChallengeHandlerType | undefined;
let pending: Promise<unknown> = Promise.resolve();

/** The app sets the handler that shows the widget (`shared/captcha`); core only asks for a token. */
export function setCaptchaChallengeHandler(handler: CaptchaChallengeHandlerType | undefined): void {
  challengeHandler = handler;
}

/**
 * Asks the user to pass the captcha and returns the token, or `null` when there is no handler or the user closed it.
 * Requests wait for each other: a token works once, so two refused requests get two checks, one after the other.
 */
export function requestCaptchaToken(challenge: CaptchaChallengeType, signal?: AbortSignal): Promise<string | null> {
  const handler = challengeHandler;
  if (!handler || !challenge.siteKey) {
    return Promise.resolve(null);
  }

  const result = pending
    .then(() => (signal?.aborted ? null : handler(challenge, signal)))
    .catch((error: unknown) => {
      Logger.error(requestCaptchaToken.name, error);
      return null;
    });
  pending = result;
  return result;
}

/** A code the user can fix by passing the check again: required or invalid; never unavailable. */
export function isCaptchaRetryableCode(code: unknown): boolean {
  return (
    typeof code === "string" &&
    [CaptchaErrorCode.Required, CaptchaErrorCode.Invalid].includes(
      code.toUpperCase() as typeof CaptchaErrorCode.Required,
    )
  );
}

export function isCaptchaCode(code: unknown): boolean {
  return typeof code === "string" && Object.values<string>(CaptchaErrorCode).includes(code.toUpperCase());
}

type ErrorLikeType = { extensions?: Record<string, unknown> | null };

/** The challenge of the first captcha error in a list of GraphQL errors. */
export function getCaptchaChallenge(
  errors: ReadonlyArray<ErrorLikeType> | undefined | null,
): CaptchaChallengeType | undefined {
  const error = errors?.find(({ extensions }) => isCaptchaCode(extensions?.code));
  const challenge = error?.extensions?.captcha as CaptchaChallengeType | undefined;

  return challenge && { ...challenge, code: challenge.code ?? (error?.extensions?.code as string) };
}

/**
 * True for an error caused by a captcha refusal: an Apollo error (GraphQL errors, or a 403/503 network error with its body),
 * or a value that carries one in its `cause`.
 */
export function isCaptchaError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as {
    graphQLErrors?: ReadonlyArray<ErrorLikeType>;
    networkError?: { result?: { errors?: ReadonlyArray<ErrorLikeType> } | string } | null;
    cause?: unknown;
  };

  const networkErrors =
    typeof candidate.networkError?.result === "object" ? candidate.networkError.result.errors : undefined;

  return (
    candidate.graphQLErrors?.some(({ extensions }) => isCaptchaCode(extensions?.code)) === true ||
    networkErrors?.some(({ extensions }) => isCaptchaCode(extensions?.code)) === true ||
    (candidate.cause !== undefined && candidate.cause !== error && isCaptchaError(candidate.cause))
  );
}

/** The captcha code of an error (CAPTCHA_REQUIRED, CAPTCHA_INVALID or CAPTCHA_UNAVAILABLE), or undefined. */
export function getCaptchaErrorCode(error: unknown): string | undefined {
  if (!isCaptchaError(error)) {
    return undefined;
  }

  const candidate = error as {
    graphQLErrors?: ReadonlyArray<ErrorLikeType>;
    networkError?: { result?: { errors?: ReadonlyArray<ErrorLikeType> } | string } | null;
    cause?: unknown;
  };
  const networkErrors =
    typeof candidate.networkError?.result === "object" ? candidate.networkError.result.errors : undefined;
  const code = [...(candidate.graphQLErrors ?? []), ...(networkErrors ?? [])]
    .map(({ extensions }) => extensions?.code)
    .find(isCaptchaCode);

  return typeof code === "string" ? code.toUpperCase() : getCaptchaErrorCode(candidate.cause);
}
