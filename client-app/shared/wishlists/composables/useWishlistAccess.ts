import { computed, toValue } from "vue";
import { WishlistAccessType } from "@/core/api/graphql/types";
import { useUser } from "@/shared/account/composables/useUser";
import type { WishlistType } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter } from "vue";

/** What the current user may do with a list. Shared by the desktop row and the mobile card. */
export function useWishlistAccess(list: MaybeRefOrGetter<WishlistType>) {
  const { isCorporateMember } = useUser();

  const isOwner = computed(() => !!toValue(list).sharingSetting?.isOwner);

  return {
    isEditable: computed(() => toValue(list).sharingSetting?.access === WishlistAccessType.Write),
    isRemovable: isOwner,
    isShareable: computed(() => isCorporateMember.value && isOwner.value),
    /** Set only when the user may see how the list is shared: sharing is a corporate feature. */
    sharingSetting: computed(() => (isCorporateMember.value ? toValue(list).sharingSetting : undefined)),
  };
}
