import { ApolloError } from "@apollo/client/core";
import { useMutation } from "@vue/apollo-composable";
import { createSharedComposable } from "@vueuse/core";
import { ref, computed } from "vue";
import { AbortReason } from "@/core/api/common/enums";
import { getSavedForLater as getSavedForLaterQuery } from "@/core/api/graphql/cart/queries/getSavedForLater";
import { MoveToSavedForLaterDocument, MoveFromSavedForLaterDocument } from "@/core/api/graphql/types";
import { useMutationBatcher } from "@/core/composables/useMutationBatcher";
import { globals } from "@/core/globals";
import { Logger } from "@/core/utilities";
import type { SavedForLaterListFragment } from "@/core/api/graphql/types";

function _useSavedForLater() {
  const { storeId, currencyCode, cultureName, userId } = globals;

  const savedForLaterList = ref<SavedForLaterListFragment>();

  const { mutate: _moveToSavedForLater, loading: _moveToSavedForLaterLoading } =
    useMutation(MoveToSavedForLaterDocument);

  const {
    add: _moveToSavedForLaterBatched,
    overflowed: moveToSavedForLaterOverflowed,
    loading: _moveToSavedForLaterBatchedLoading,
  } = useMutationBatcher(_moveToSavedForLater);

  async function moveToSavedForLater(cartId: string, itemIds: string[]) {
    try {
      const moveResult = await _moveToSavedForLaterBatched({
        command: {
          storeId,
          userId,
          cultureName,
          currencyCode,
          cartId,
          lineItemIds: itemIds,
        },
      });

      savedForLaterList.value = moveResult?.data?.moveToSavedForLater?.list;
    } catch (err) {
      if (err instanceof ApolloError && err.networkError?.toString() === (AbortReason.Explicit as string)) {
        return;
      }
      Logger.error(`useSavedForLater.${moveToSavedForLater.name}`, err);
    }
  }

  const { mutate: _moveFromSavedForLater, loading: _moveFromSavedForLaterLoading } =
    useMutation(MoveFromSavedForLaterDocument);

  const {
    add: _moveFromSavedForLaterBatched,
    overflowed: moveFromSavedForLaterOverflowed,
    loading: _moveFromSavedForLaterBatchedLoading,
  } = useMutationBatcher(_moveFromSavedForLater);

  /** @returns the ids of the items that were moved: those the list has no more */
  async function moveFromSavedForLater(cartId: string, itemIds: string[]): Promise<string[]> {
    try {
      const moveResult = await _moveFromSavedForLaterBatched({
        command: {
          storeId,
          userId,
          cultureName,
          currencyCode,
          cartId,
          lineItemIds: itemIds,
        },
      });

      const list = moveResult?.data?.moveFromSavedForLater?.list;
      savedForLaterList.value = list;

      return list ? itemIds.filter((id) => !list.items.some((item) => item.id === id)) : [];
    } catch (err) {
      if (!(err instanceof ApolloError && err.networkError?.toString() === (AbortReason.Explicit as string))) {
        Logger.error(`useSavedForLater.${moveFromSavedForLater.name}`, err);
      }

      return [];
    }
  }

  const _getSavedForLaterLoading = ref(false);
  async function getSavedForLater() {
    try {
      _getSavedForLaterLoading.value = true;
      savedForLaterList.value = await getSavedForLaterQuery();
    } catch (err) {
      Logger.error(`useSavedForLater.${getSavedForLater.name}`, err);
    } finally {
      _getSavedForLaterLoading.value = false;
    }
  }

  const availableItems = computed(() => savedForLaterList.value?.items.filter((item) => item.product) ?? []);
  const hasAvailableItems = computed(() => availableItems.value.length > 0);

  return {
    savedForLaterList,
    availableItems,
    hasAvailableItems,

    moveToSavedForLater,
    moveToSavedForLaterOverflowed,
    moveFromSavedForLater,
    moveFromSavedForLaterOverflowed,
    getSavedForLater,

    loading: computed(
      () =>
        _moveToSavedForLaterLoading.value ||
        _moveToSavedForLaterBatchedLoading.value ||
        _moveFromSavedForLaterLoading.value ||
        _moveFromSavedForLaterBatchedLoading.value ||
        _getSavedForLaterLoading.value,
    ),
  };
}

export const useSavedForLater = createSharedComposable(_useSavedForLater);
