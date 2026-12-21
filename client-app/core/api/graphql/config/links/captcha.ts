import { ApolloLink, Observable } from "@apollo/client/core";
import { DEFAULT_REQUEST_TIMEOUT } from "@/core/api/graphql/consts";
import { CAPTCHA_TOKEN_HEADER, getCaptchaChallenge, isCaptchaRetryableCode, requestCaptchaToken } from "@/core/captcha";
import type { CaptchaChallengeType } from "@/core/captcha";
import type { DefaultContext, FetchResult, Operation } from "@apollo/client/core";

const MAX_ATTEMPTS = 2;

type ServerErrorType = { statusCode?: number; result?: FetchResult | string };

function getRetryableChallenge(error: ServerErrorType): CaptchaChallengeType | undefined {
  const body = typeof error?.result === "object" ? error.result : undefined;
  const challenge = getCaptchaChallenge(body?.errors);

  return challenge && isCaptchaRetryableCode(challenge.code) ? challenge : undefined;
}

type ContextType = DefaultContext & { fetchOptions?: RequestInit; callerSignal?: AbortSignal };

function getCallerSignal(operation: Operation): AbortSignal | undefined {
  return (operation.getContext() as ContextType).callerSignal;
}

function setCaptchaToken(operation: Operation, token: string): void {
  operation.setContext((context: ContextType) => {
    // The first request's timeout kept running while the check was open: a fresh one, still cancelled by the caller
    const timeout = AbortSignal.timeout(DEFAULT_REQUEST_TIMEOUT);
    return {
      headers: { ...context.headers, [CAPTCHA_TOKEN_HEADER]: token },
      fetchOptions: {
        ...context.fetchOptions,
        signal: context.callerSignal ? AbortSignal.any([timeout, context.callerSignal]) : timeout,
      },
    };
  });
}

/**
 * When the backend refuses an operation for a captcha (HTTP 403 with CAPTCHA_REQUIRED or CAPTCHA_INVALID), shows the check
 * and repeats the operation with the token in the X-Captcha-Token header. Every form gets this without changes.
 * Only a refusal of the whole request is repeated: a 200 answer with a captcha error on one field next to fields that ran
 * is passed on as it is, so nothing runs twice.
 */
export const captchaLink = new ApolloLink((operation, forward) => {
  return new Observable<FetchResult>((observer) => {
    let attempts = 0;
    let subscription: { unsubscribe(): void } | undefined;
    let closed = false;
    // HttpLink passes a refused request's body on as a result first, then the error: the result waits for the check
    let heldResult: FetchResult | undefined;

    function fail(error: ServerErrorType): void {
      if (heldResult) {
        observer.next(heldResult);
        heldResult = undefined;
      }
      observer.error(error);
    }

    // Closes the check when the caller gives up on the request (unsubscribes or aborts it)
    const checkClosed = new AbortController();

    async function retry(challenge: CaptchaChallengeType, error: ServerErrorType): Promise<void> {
      attempts++;
      const token = await requestCaptchaToken(challenge, checkClosed.signal);

      if (closed) {
        return;
      }

      if (!token || getCallerSignal(operation)?.aborted) {
        fail(error);
        return;
      }

      heldResult = undefined;
      setCaptchaToken(operation, token);
      run();
    }

    function run(): void {
      subscription = forward(operation).subscribe({
        next: (result) => {
          if (attempts < MAX_ATTEMPTS && getRetryableChallenge({ result })) {
            heldResult = result;
            return;
          }
          observer.next(result);
        },
        complete: () => {
          // A 200 answer with a captcha error on one field: nothing to repeat, pass it on as it is
          if (heldResult) {
            observer.next(heldResult);
            heldResult = undefined;
          }
          observer.complete();
        },
        error: (error: ServerErrorType) => {
          const challenge = getRetryableChallenge(error);

          if (!challenge || attempts >= MAX_ATTEMPTS) {
            fail(error);
            return;
          }

          void retry(challenge, error);
        },
      });
    }

    run();

    return () => {
      closed = true;
      checkClosed.abort();
      subscription?.unsubscribe();
    };
  });
});
