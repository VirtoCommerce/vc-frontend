<template>
  <VcModal variant="warning" class="unsuccessful-create-list-modal">
    <template #actions="{ close }">
      <VcButton class="unsuccessful-create-list-modal__ok-button" @click="close">
        {{ $t("shared.wishlists.unsuccessful_create_wishlist_modal.ok_button") }}
      </VcButton>
    </template>

    {{ $t("shared.wishlists.unsuccessful_create_wishlist_modal.message") }}
  </VcModal>
</template>

<style lang="scss">
.unsuccessful-create-list-modal {
  &__ok-button {
    @apply mx-auto;
  }
}
</style>
