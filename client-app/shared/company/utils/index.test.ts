import { describe, expect, it } from "vitest";
import { ContactStatus } from "../types";
import { convertToExtendedContact } from "./index";
import type { ContactType } from "@/core/api/graphql/types";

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
