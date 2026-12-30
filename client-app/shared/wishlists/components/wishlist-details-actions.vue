<template>
  <div class="wishlist-details-actions">
    <VcButton
      data-test-id="add-all-to-cart-button"
      :disabled="busy || !hasItems"
      size="sm"
      variant="outline"
      prepend-icon="cart"
      class="wishlist-details-actions__cart-action"
      @click="emit('addAllToCart')"
    >
      {{ $t("shared.wishlists.list_details.add_all_to_cart_button") }}
    </VcButton>

    <VcButton
      :disabled="busy || !hasItems"
      :loading="buyNowLoading"
      size="sm"
      prepend-icon="cart-check"
      class="wishlist-details-actions__cart-action"
      @click="emit('buyNow')"
    >
      {{ $t("common.buttons.buy_now") }}
    </VcButton>

    <VcButton
      :disabled="busy || !dirty || !listReady"
      size="sm"
      variant="outline"
      prepend-icon="save-v2"
      class="wishlist-details-actions__list-action"
      @click="emit('saveChanges')"
    >
      {{ $t("common.buttons.save_changes") }}
    </VcButton>

    <VcButton
      :disabled="busy || !listReady"
      size="sm"
      variant="outline"
      prepend-icon="settings"
      class="wishlist-details-actions__list-action"
      @click="emit('openSettings')"
    >
      {{ $t("shared.wishlists.list_details.list_settings_button") }}
    </VcButton>

    <VcButton
      v-if="shareable"
      :disabled="busy"
      size="sm"
      variant="outline"
      prepend-icon="users"
      class="wishlist-details-actions__list-action"
      @click="emit('share')"
    >
      {{ $t("shared.wishlists.list_card.share_button") }}
    </VcButton>
  </div>
</template>

<script setup lang="ts">
interface IEmits {
  (event: "addAllToCart"): void;
  (event: "buyNow"): void;
  (event: "saveChanges"): void;
  (event: "openSettings"): void;
  (event: "share"): void;
}

interface IProps {
  busy?: boolean;
  hasItems?: boolean;
  dirty?: boolean;
  listReady?: boolean;
  buyNowLoading?: boolean;
  shareable?: boolean;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();
</script>

<style lang="scss">
.wishlist-details-actions {
  @apply flex flex-wrap gap-3;

  &__cart-action {
    @apply w-full;

    @media (width >= theme("screens.md")) {
      @apply order-last w-auto;
    }
  }

  &__list-action {
    @apply grow;
  }
}
</style>
