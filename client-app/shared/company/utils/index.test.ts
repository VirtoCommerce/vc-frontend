import { describe, expect, it } from "vitest";
import { ContactStatus } from "../types";
import { canBeImpersonated, convertToExtendedContact } from "./index";
import type { ContactType, UserType } from "@/core/api/graphql/types";

const FALLBACK = "Invite sent";

function createContact(overrides: Partial<ContactType>): ContactType {
  return {
    id: "contact-1",
    firstName: "Jane",
    lastName: "Doe",
    fullName: "Jane Doe",
    emails: ["jane@example.com"],
    status: ContactStatus.Approved,
    ...overrides,
  } as ContactType;
}

function createAccount(userType: string | null, overrides: Partial<UserType> = {}): UserType {
  return { id: "user-1", userType, isAdministrator: false, lockedState: false, ...overrides } as UserType;
}

describe("convertToExtendedContact", () => {
  it("shows the name of an active member", () => {
    const result = convertToExtendedContact(createContact({ statusInOrganization: ContactStatus.Approved }), FALLBACK);

    expect(result.fullName).toBe("Jane Doe");
  });

  it("shows the placeholder for a new invitee", () => {
    const result = convertToExtendedContact(createContact({ status: ContactStatus.Invited }), FALLBACK);

    expect(result.fullName).toBe(FALLBACK);
  });

  it("shows the placeholder for an existing customer invited to the organization", () => {
    const result = convertToExtendedContact(
      createContact({ status: ContactStatus.Approved, statusInOrganization: ContactStatus.Invited }),
      FALLBACK,
    );

    expect(result.fullName).toBe(FALLBACK);
  });

  it("shows the placeholder when the name is empty", () => {
    const result = convertToExtendedContact(
      createContact({ firstName: "", lastName: "", fullName: "", statusInOrganization: ContactStatus.Approved }),
      FALLBACK,
    );

    expect(result.fullName).toBe(FALLBACK);
  });

  it("keeps the e-mail of the invitation", () => {
    const result = convertToExtendedContact(
      createContact({ statusInOrganization: ContactStatus.Invited, emails: ["jane@example.com"] }),
      FALLBACK,
    );

    expect(result.extended.emails).toEqual(["jane@example.com"]);
  });
});

describe("canBeImpersonated", () => {
  it.each<[Partial<ContactType>, boolean]>([
    [{ statusInOrganization: "Approved" }, true],
    [{ statusInOrganization: "Approved", isLockedInOrganization: true }, false],
    [{ statusInOrganization: "Approved", securityAccounts: [] }, false],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("Customer")] }, true],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("customer")] }, true],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("")] }, true],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount(null)] }, true],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("Manager")] }, false],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("Administrator")] }, false],
    [
      { statusInOrganization: "Approved", securityAccounts: [createAccount("Customer", { isAdministrator: true })] },
      false,
    ],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("Customer", { lockedState: true })] }, false],
    [{ statusInOrganization: "Invited" }, false],
    [{ statusInOrganization: "Rejected" }, false],
    [{ statusInOrganization: "Deleted" }, false],
    [{ statusInOrganization: undefined }, true],
    [{ statusInOrganization: undefined, status: "New" }, true],
    [{ statusInOrganization: undefined, status: "Invited" }, false],
  ])("checks the member %j: %s", (overrides, expectedCanBeImpersonated) => {
    // Arrange
    const securityAccounts = [{ id: "user-1" } as UserType];
    const contact = createContact({ status: undefined, securityAccounts, ...overrides });

    // Act
    const result = canBeImpersonated(contact);

    // Assert
    expect(result).toBe(expectedCanBeImpersonated);
  });
});
