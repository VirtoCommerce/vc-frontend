import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { WishlistAccessType } from "@/core/api/graphql/types";
import { useWishlistAccess } from "./useWishlistAccess";
import type { WishlistType } from "@/core/api/graphql/types";

const mocks = await vi.hoisted(async () => {
  const vue = await import("vue");
  return { isCorporateMember: vue.ref(true) };
});

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ isCorporateMember: mocks.isCorporateMember }),
}));

function canShare(access: WishlistAccessType, isOwner: boolean): boolean {
  return useWishlistAccess({ sharingSetting: { access, isOwner } } as WishlistType).isShareable.value;
}

beforeEach(() => {
  mocks.isCorporateMember.value = true;
});

describe("useWishlistAccess", () => {
  it("lets only a corporate owner with write access share a list", () => {
    expect(canShare(WishlistAccessType.Write, true)).toBe(true);
    expect(canShare(WishlistAccessType.Read, true)).toBe(false);
    expect(canShare(WishlistAccessType.Write, false)).toBe(false);

    mocks.isCorporateMember.value = false;

    expect(canShare(WishlistAccessType.Write, true)).toBe(false);
  });

  it("allows nothing until the list is loaded, and follows the list once it is", () => {
    const list = ref<WishlistType>();
    const { isEditable, isRemovable, isShareable, sharingSetting } = useWishlistAccess(list);
    const access = () => [isEditable.value, isRemovable.value, isShareable.value, !!sharingSetting.value];

    expect(access()).toEqual([false, false, false, false]);

    list.value = { sharingSetting: { access: WishlistAccessType.Write, isOwner: true } } as WishlistType;

    expect(access()).toEqual([true, true, true, true]);
  });
});
