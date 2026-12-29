import { uniqBy } from "lodash-es";
import { ContactStatus } from "../types";
import type { ExtendedContactType } from "../types";
import type { ContactType, RoleType, UserType } from "@/core/api/graphql/types";

const BLOCKING_STATUSES = new Set<string>([
  ContactStatus.Invited,
  ContactStatus.Rejected,
  ContactStatus.Deleted,
  ContactStatus.Locked,
]);

export function getContactEmailAddresses(contact: ContactType): string[] {
  let emails: string[] = [];

  if (contact.emails?.length) {
    emails = contact.emails;
  } else if (contact.securityAccounts?.[0]?.email) {
    emails = [contact.securityAccounts[0].email];
  }

  return emails;
}

export function getFullName(contact: ContactType): string {
  return contact.fullName || contact.name || `${contact.firstName} ${contact.lastName}`;
}

export function getContactRoles(contact: ContactType): RoleType[] {
  const orgRoles = contact.rolesInOrganization ?? [];
  const globalRoles = contact.securityAccounts?.flatMap((sa) => sa.roles ?? []) ?? [];

  return uniqBy(
    [...orgRoles, ...globalRoles].filter((r) => r.id),
    "id",
  );
}

export function isInvitedContact(contact: ContactType): boolean {
  // The status in the organization shows an invitation to an existing customer, whose own status is active
  const status = contact.statusInOrganization ?? contact.status;

  return !status || status === ContactStatus.Invited.toString();
}

export function convertToExtendedContact(contact: ContactType, fullNameFallback: string): ExtendedContactType {
  const contactFullName: string = getFullName(contact).trim();

  return {
    ...contact,
    fullName: !isInvitedContact(contact) && contactFullName ? contactFullName : fullNameFallback,
    extended: {
      roles: getContactRoles(contact),
      emails: getContactEmailAddresses(contact),
    },
  };
}

export function canBeImpersonated(contact: ContactType): boolean {
  const account = contact.securityAccounts?.[0];

  if (!account) {
    return false;
  }

  const status = getDisplayStatus(contact);
  const isBlocked = !!account.lockedState || (!!status && BLOCKING_STATUSES.has(status));

  return !isBlocked && isCustomer(account);
}

export function getDisplayStatus(contact: ContactType): string | undefined {
  return contact.isLockedInOrganization ? ContactStatus.Locked : (contact.statusInOrganization ?? contact.status);
}

// The platform treats an empty user type as Customer.
function isCustomer(account: UserType): boolean {
  const { isAdministrator, userType } = account;

  return !isAdministrator && (!userType || "Customer".localeCompare(userType, "en", { sensitivity: "accent" }) === 0);
}
