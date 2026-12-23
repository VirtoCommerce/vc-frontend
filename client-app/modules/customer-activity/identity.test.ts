import { describe, it, expect } from "vitest";
import { getCustomerIdentity, getIdentityKey } from "./identity";
import type { CustomerIdentitySourceType } from "./identity";

function source(
  user: { id: string } | undefined,
  organization?: { id: string },
  operator?: object,
): CustomerIdentitySourceType {
  return {
    isAuthenticated: { value: Boolean(user) },
    user: {
      get value() {
        if (!user) {
          throw new Error("User is missing.");
        }
        return user;
      },
    },
    organization: { value: organization ?? null },
    operator: { value: operator ?? null },
  };
}

describe("getCustomerIdentity", () => {
  it("is empty for a signed-out visitor and reads nothing that throws", () => {
    expect(getCustomerIdentity(source(undefined))).toBeUndefined();
  });

  it("maps the signed-in user", () => {
    expect(getCustomerIdentity(source({ id: "user-1" }, { id: "org-1" }))).toEqual({
      userId: "user-1",
      organizationId: "org-1",
      isOnBehalf: false,
    });
  });

  it("tells that an operator acts for the user, not who", () => {
    const [identity, onBehalf] = [undefined, { userName: "rep" }].map((operator) =>
      getCustomerIdentity(source({ id: "user-1" }, { id: "org-1" }, operator)),
    );

    expect(onBehalf).toEqual({ ...identity, isOnBehalf: true });
    expect(getIdentityKey(onBehalf)).not.toBe(getIdentityKey(identity));
  });

  it("leaves the organization undefined, not empty, when absent", () => {
    expect(getCustomerIdentity(source({ id: "user-1" }))?.organizationId).toBeUndefined();
  });
});
