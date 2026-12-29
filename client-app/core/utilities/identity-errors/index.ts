import { IdentityErrors } from "@/core/enums";

const lockoutErrors = new Set<string>([
  IdentityErrors.USER_IS_LOCKED_OUT,
  IdentityErrors.USER_IS_LOCKED_IN_ORGANIZATION,
]);

const organizationSwitchErrors = new Set<string>([
  IdentityErrors.INVALID_ORGANIZATION_ID,
  IdentityErrors.USER_IS_LOCKED_IN_ORGANIZATION,
  IdentityErrors.USER_INVITATION_PENDING_IN_ORGANIZATION,
  IdentityErrors.USER_IS_REJECTED_IN_ORGANIZATION,
  IdentityErrors.USER_IS_REMOVED_FROM_ORGANIZATION,
]);

export function isLockoutError(errorCode: string | null | undefined): boolean {
  return lockoutErrors.has(errorCode ?? "");
}

export function isOrganizationSwitchError(errorCode: string | null | undefined): boolean {
  return organizationSwitchErrors.has(errorCode ?? "");
}
