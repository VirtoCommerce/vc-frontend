import { computed, toValue } from "vue";
import { WishlistAccessType } from "@/core/api/graphql/types";
import { useUser } from "@/shared/account/composables/useUser";
import type { WishlistType } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter } from "vue";

/** What the current user may do with a list; nothing while the list is not loaded. */
export function useWishlistAccess(list: MaybeRefOrGetter<WishlistType | undefined>) {
  const { isCorporateMember } = useUser();

  const isEditable = computed(() => toValue(list)?.sharingSetting?.access === WishlistAccessType.Write);
  const isOwner = computed(() => !!toValue(list)?.sharingSetting?.isOwner);

  return {
    isEditable,
    isRemovable: isOwner,
    // `isOwner` as well as write access: the two are independent, and changing the scope revokes an audience a
    // non-owner cannot even see — the backend resolves `targets` for the owner only.
    isShareable: computed(() => isCorporateMember.value && isOwner.value && isEditable.value),
    /** Set only when the user may see how the list is shared: sharing is a corporate feature. */
    sharingSetting: computed(() => (isCorporateMember.value ? toValue(list)?.sharingSetting : undefined)),
  };
}
