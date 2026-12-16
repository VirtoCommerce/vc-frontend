import { describe, expect, it, vi } from "vitest";
import { PlatformPermissions } from "@/core/enums";
import { useUser } from "./useUser";
import type { UserType } from "@/core/api/graphql/account/queries/getMe";

vi.mock("@/core/api/graphql/account", () => ({}));
vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: vi.fn(), closeModal: vi.fn() }) }));
vi.mock("@/shared/broadcast", () => ({
  TabsType: {},
  useBroadcast: () => ({ emit: vi.fn(), on: vi.fn() }),
  userLockedEvent: "userLocked",
  userReloadEvent: "userReload",
  passwordExpiredEvent: "passwordExpired",
  pageReloadEvent: "pageReload",
}));
vi.mock("@/core/composables/useAuth", () => ({ useAuth: () => ({}) }));

// What xAPI `me.permissions` returns for an operator whose role has
// Login on behalf scoped to B2B-store.
const SCOPED_LOGIN_ON_BEHALF =
  'platform:security:loginOnBehalf|[{"storeId":"B2B-store","type":"StoreSelectedScope","label":"B2B-store","scope":"B2B-store"}]';

function signIn(permissions: string[]) {
  const user = useUser();
  user.setUser({ id: "op", userName: "operator", isAdministrator: false, permissions } as unknown as UserType);
  return user;
}

describe("useUser.checkPermissions with Login on behalf", () => {
  it("accepts the plain permission", () => {
    expect(signIn([PlatformPermissions.CanImpersonate]).checkPermissions(PlatformPermissions.CanImpersonate)).toBe(
      true,
    );
  });

  it("accepts the store-scoped permission", () => {
    expect(signIn([SCOPED_LOGIN_ON_BEHALF]).checkPermissions(PlatformPermissions.CanImpersonate)).toBe(true);
  });

  it("does not accept a permission whose name only starts with the requested one", () => {
    const user = signIn([
      `${PlatformPermissions.CanImpersonate}Extra`,
      `${PlatformPermissions.CanImpersonate}Extra|[{"type":"StoreSelectedScope","scope":"B2B-store"}]`,
    ]);

    expect(user.checkPermissions(PlatformPermissions.CanImpersonate)).toBe(false);
  });
});
