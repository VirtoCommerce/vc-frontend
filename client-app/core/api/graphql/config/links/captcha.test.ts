import { ApolloLink, Observable, execute, gql } from "@apollo/client/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setCaptchaChallengeHandler } from "@/core/captcha";
import { captchaLink } from "./captcha";
import type { FetchResult } from "@apollo/client/core";

const MUTATION = gql`
  mutation RequestRegistration {
    requestRegistration {
      result {
        succeeded
      }
    }
  }
`;

const challenge = {
  code: "CAPTCHA_REQUIRED",
  provider: "Simulator",
  siteKey: "simulator",
  action: "requestRegistration",
};

function refusal(code = "CAPTCHA_REQUIRED") {
  return Object.assign(new Error("Response not successful: Received status code 403"), {
    statusCode: 403,
    result: {
      data: { requestRegistration: null },
      errors: [{ message: "captcha", extensions: { code, captcha: { ...challenge, code } } }],
    },
  });
}

const success: FetchResult = { data: { requestRegistration: { result: { succeeded: true } } } };

/** Runs the mutation through the captcha link; `answers` are the server's replies, one per request. */
function run(answers: Array<Error | FetchResult>) {
  const headers: Array<Record<string, string> | undefined> = [];
  const terminatingLink = new ApolloLink(
    (operation) =>
      new Observable((observer) => {
        headers.push(operation.getContext().headers as Record<string, string> | undefined);
        const answer = answers.shift();
        if (answer instanceof Error) {
          // Like HttpLink: a refused request with a body that has data is passed on as a result first, then as the error
          const body = (answer as { result?: FetchResult }).result;
          if (body?.data !== undefined) {
            observer.next(body);
          }
          observer.error(answer);
        } else {
          observer.next(answer!);
          observer.complete();
        }
      }),
  );

  return new Promise<{ result?: FetchResult; error?: unknown; headers: typeof headers }>((resolve) => {
    let result: FetchResult | undefined;
    execute(ApolloLink.from([captchaLink, terminatingLink]), { query: MUTATION }).subscribe({
      next: (value) => (result = value),
      error: (error: unknown) => resolve({ result, error, headers }),
      complete: () => resolve({ result, headers }),
    });
  });
}

afterEach(() => setCaptchaChallengeHandler(undefined));

describe("captchaLink", () => {
  it("shows the check and repeats the request with the token", async () => {
    const handler = vi.fn().mockResolvedValue("pass:1");
    setCaptchaChallengeHandler(handler);

    const { result, headers } = await run([refusal(), success]);

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "Simulator", siteKey: "simulator" }),
      expect.any(AbortSignal),
    );
    expect(result).toEqual(success);
    expect(headers[1]?.["X-Captcha-Token"]).toBe("pass:1");
  });

  it("passes the refusal on when the user closes the check, and not before", async () => {
    let close!: (token: string | null) => void;
    setCaptchaChallengeHandler(() => new Promise((resolve) => (close = resolve)));
    const settled = vi.fn();

    const outcome = run([refusal(), success]).then((value) => {
      settled();
      return value;
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(settled).not.toHaveBeenCalled();

    close(null);
    const { result, error, headers } = await outcome;

    expect(result?.errors?.[0]?.extensions?.code).toBe("CAPTCHA_REQUIRED");
    expect((error as { statusCode: number }).statusCode).toBe(403);
    expect(headers).toHaveLength(1);
  });

  it("does not ask again when the provider is unavailable", async () => {
    const handler = vi.fn();
    setCaptchaChallengeHandler(handler);

    const { error } = await run([refusal("CAPTCHA_UNAVAILABLE")]);

    expect(error).toBeDefined();
    expect(handler).not.toHaveBeenCalled();
  });

  it("stops after two checks", async () => {
    const handler = vi.fn().mockResolvedValue("token");
    setCaptchaChallengeHandler(handler);

    const { error, headers } = await run([refusal(), refusal("CAPTCHA_INVALID"), refusal("CAPTCHA_INVALID"), success]);

    expect(error).toBeDefined();
    expect(handler).toHaveBeenCalledTimes(2);
    expect(headers).toHaveLength(3);
  });

  it("closes the check when the caller gives up on the request", async () => {
    let signal: AbortSignal | undefined;
    setCaptchaChallengeHandler((_challenge, abortSignal) => {
      signal = abortSignal;
      return new Promise(() => {});
    });
    const terminatingLink = new ApolloLink(() => new Observable((observer) => observer.error(refusal())));

    const subscription = execute(ApolloLink.from([captchaLink, terminatingLink]), { query: MUTATION }).subscribe({});
    await new Promise((resolve) => setTimeout(resolve, 10));
    subscription.unsubscribe();

    expect(signal?.aborted).toBe(true);
  });

  it("leaves other errors alone", async () => {
    const handler = vi.fn();
    setCaptchaChallengeHandler(handler);

    const { error } = await run([new Error("network down")]);

    expect((error as Error).message).toBe("network down");
    expect(handler).not.toHaveBeenCalled();
  });
});
