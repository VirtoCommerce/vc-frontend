import { computed, toValue } from "vue";
import { WishlistAccessType } from "@/core/api/graphql/types";
import { useUser } from "@/shared/account/composables/useUser";
import type { WishlistType } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter } from "vue";

/** What the current user may do with a list; shared by the list cards so mobile and desktop grant the same rights. */
export function useWishlistAccess(list: MaybeRefOrGetter<WishlistType>) {
  const { isCorporateMember } = useUser();

  const isEditable = computed(() => toValue(list).sharingSetting?.access === WishlistAccessType.Write);
  const isOwner = computed(() => !!toValue(list).sharingSetting?.isOwner);
  const isShareable = computed(() => isCorporateMember.value && isOwner.value);
  const hasSharingStatus = computed(() => isCorporateMember.value && !!toValue(list).sharingSetting);

  return {
    isEditable,
    isRemovable: isOwner,
    isShareable,
    hasSharingStatus,
  };
}
