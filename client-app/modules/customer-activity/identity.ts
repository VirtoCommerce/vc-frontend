export type CustomerIdentityType = {
  /** The platform user id: what the backend sends its events under. */
  userId: string;
  organizationId?: string;
  /** The user name of the operator who acts for the user. Never sent: the backend takes the operator from the token. */
  operatorName?: string;
};

type ReadableRefType<T> = { readonly value: T };

/** A slice of `useUser()`, whose `user` throws before the user loads: `isAuthenticated` is read first. */
export type CustomerIdentitySourceType = {
  isAuthenticated: ReadableRefType<boolean>;
  user: ReadableRefType<{ id: string }>;
  organization: ReadableRefType<{ id: string } | null | undefined>;
  operator: ReadableRefType<{ userName: string } | null | undefined>;
};

export function getCustomerIdentity(source: CustomerIdentitySourceType): CustomerIdentityType | undefined {
  if (!source.isAuthenticated.value) {
    return undefined;
  }

  return {
    userId: source.user.value.id,
    organizationId: source.organization.value?.id || undefined,
    operatorName: source.operator.value?.userName,
  };
}

/** Empty for a guest. */
export function getIdentityKey(identity: CustomerIdentityType | undefined): string {
  return identity ? [identity.userId, identity.organizationId ?? "", identity.operatorName ?? ""].join("|") : "";
}
