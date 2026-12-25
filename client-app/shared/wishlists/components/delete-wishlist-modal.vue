<template>
  <VcModal
    :title="$t('shared.wishlists.delete_wishlist_modal.title')"
    variant="danger"
    icon="warning"
    test-id="delete-wishlist-modal"
    class="delete-wishlist-modal"
  >
    <i18n-t keypath="shared.wishlists.delete_wishlist_modal.message" tag="p" scope="global">
      <template #listName>
        <span class="delete-wishlist-modal__list-name">{{ list.name }}</span>
      </template>
    </i18n-t>

    <template #actions="{ close }">
      <VcButton data-test-id="delete-button" :loading="loading" color="danger" @click="remove(close)">
        {{ $t("shared.wishlists.delete_wishlist_modal.delete_button") }}
      </VcButton>

      <!-- The dialog opens on Cancel, so Enter on a freshly opened dialog does not delete. -->
      <VcButton
        data-test-id="cancel-button"
        data-autofocus
        class="delete-wishlist-modal__cancel-button"
        color="secondary"
        variant="outline"
        @click="close"
      >
        {{ $t("shared.wishlists.delete_wishlist_modal.cancel_button") }}
      </VcButton>
    </template>
  </VcModal>
</template>

<script setup lang="ts">
import { useWishlists } from "../composables";
import type { WishlistType } from "@/core/api/graphql/types";

interface IProps {
  list: WishlistType;
}

const props = defineProps<IProps>();

const { loading, removeWishlist } = useWishlists();

async function remove(closingHandle: () => void) {
  const result: boolean = await removeWishlist(props.list.id);

  if (result) {
    closingHandle();
  }
}
</script>

<style lang="scss">
.delete-wishlist-modal {
  &__list-name {
    @apply font-black;
  }

  &__cancel-button {
    @apply ms-auto;
  }
}
</style>
