export type CustomerIdentityType = {
  /** The platform user id: what the backend sends its events under. */
  userId: string;
  organizationId?: string;
};

type ReadableRefType<T> = { readonly value: T };

/** The slice of `useUser()` the identity is read from; `user` throws before the user loads, hence `isAuthenticated` first. */
export type CustomerIdentitySourceType = {
  isAuthenticated: ReadableRefType<boolean>;
  user: ReadableRefType<{ id: string }>;
  organization: ReadableRefType<{ id: string } | null | undefined>;
};

/** `undefined` for a signed-out visitor. */
export function getCustomerIdentity(source: CustomerIdentitySourceType): CustomerIdentityType | undefined {
  if (!source.isAuthenticated.value) {
    return undefined;
  }

  return {
    userId: source.user.value.id,
    organizationId: source.organization.value?.id || undefined,
  };
}

export function getIdentityKey(identity: CustomerIdentityType | undefined): string {
  return identity ? `${identity.userId}|${identity.organizationId ?? ""}` : "";
}
