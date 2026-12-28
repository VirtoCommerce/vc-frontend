import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerAccount } from "./registerAccount";
import { sendPasswordResetEmail } from "./sendPasswordResetEmail";
import { sendVerifyEmail } from "./sendVerifyEmail";
import type { HandlesCaptchaErrorsContextType } from "@/core/captcha";

const { mutate } = vi.hoisted(() => ({ mutate: vi.fn() }));

vi.mock("@/core/api/graphql/client", () => ({ graphqlClient: { mutate } }));
vi.mock("@/core/globals", () => ({ globals: { storeId: "store", cultureName: "en-US" } }));

type SendType = (context?: HandlesCaptchaErrorsContextType) => Promise<unknown>;

const operations: [string, SendType][] = [
  ["registerAccount", (context) => registerAccount({ storeId: "store" } as never, context)],
  ["sendPasswordResetEmail", (context) => sendPasswordResetEmail({ loginOrEmail: "a@example.com" }, context)],
  ["sendVerifyEmail", (context) => sendVerifyEmail("user", context)],
];

describe("captcha error context of the anonymous account mutations", () => {
  beforeEach(() => {
    mutate.mockReset().mockResolvedValue({ data: {} });
  });

  it.each(operations)("%s leaves a refusal to the generic error handler by default", async (_, send) => {
    await send();

    expect(mutate.mock.calls[0][0].context?.handlesCaptchaErrors).toBeUndefined();
  });

  it.each(operations)("%s passes the context of a form that shows the refusal itself", async (_, send) => {
    await send({ handlesCaptchaErrors: true });

    expect(mutate.mock.calls[0][0].context).toEqual({ handlesCaptchaErrors: true });
  });
});
