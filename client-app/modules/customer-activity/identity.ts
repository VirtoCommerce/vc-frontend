export type CustomerIdentityType = {
  /** The platform user id: what the backend sends its events under. */
  userId: string;
  organizationId?: string;
  /** Whether an operator acts for the user. Not who: the backend takes that from the token. */
  isOnBehalf: boolean;
};

type ReadableRefType<T> = { readonly value: T };

/** A slice of `useUser()`, whose `user` throws before the user loads: `isAuthenticated` is read first. */
export type CustomerIdentitySourceType = {
  isAuthenticated: ReadableRefType<boolean>;
  user: ReadableRefType<{ id: string }>;
  organization: ReadableRefType<{ id: string } | null | undefined>;
  operator: ReadableRefType<object | null | undefined>;
};

export function getCustomerIdentity(source: CustomerIdentitySourceType): CustomerIdentityType | undefined {
  if (!source.isAuthenticated.value) {
    return undefined;
  }

  return {
    userId: source.user.value.id,
    organizationId: source.organization.value?.id || undefined,
    isOnBehalf: !!source.operator.value,
  };
}

/** Empty for a guest. */
export function getIdentityKey(identity: CustomerIdentityType | undefined): string {
  return identity
    ? [identity.userId, identity.organizationId ?? "", identity.isOnBehalf ? "on-behalf" : ""].join("|")
    : "";
}
