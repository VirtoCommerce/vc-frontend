<template>
  <VcActionMenu :aria-label="ariaLabel" :data-test-id="compact ? 'wishlist-card-menu-button' : undefined">
    <template v-if="!compact" #trigger="{ triggerProps }">
      <VcButton
        data-test-id="wishlist-card-menu-button"
        :aria-label="ariaLabel || $t('common.labels.actions')"
        icon
        color="secondary"
        variant="outline"
        size="xs"
        v-bind="triggerProps"
      >
        <VcIcon name="cog" variant="solid" />
      </VcButton>
    </template>

    <VcMenuItem data-test-id="wishlist-card-edit-menu-item" color="secondary" nowrap @click="$emit('edit')">
      <VcIcon name="edit" />

      <span>{{ $t("shared.wishlists.list_card.rename_list_button") }}</span>
    </VcMenuItem>

    <VcMenuItem
      v-if="shareable"
      data-test-id="wishlist-card-share-menu-item"
      color="secondary"
      nowrap
      @click="$emit('share')"
    >
      <VcIcon name="users" />

      <span>{{ $t("shared.wishlists.list_card.share_button") }}</span>
    </VcMenuItem>

    <VcMenuItem
      v-if="removable"
      data-test-id="wishlist-card-remove-menu-item"
      color="secondary"
      nowrap
      @click="$emit('remove')"
    >
      <VcIcon name="delete-2" color="danger" />

      <span>{{ $t("shared.wishlists.list_card.remove_list_button") }}</span>
    </VcMenuItem>
  </VcActionMenu>
</template>

<script setup lang="ts">
interface IEmits {
  (event: "edit"): void;
  (event: "share"): void;
  (event: "remove"): void;
}

interface IProps {
  /** Sharing is a corporate feature; without it the menu is rename only. */
  shareable?: boolean;
  /** Removing a list is the owner's call: a co-member of an organization list may write it but not delete it. */
  removable?: boolean;
  /** The ⋮ button of a mobile card in place of the cog button. */
  compact?: boolean;
  /** Names the button and the menu; in a card, include the list's name. Default: "Actions", translated. */
  ariaLabel?: string;
}

defineEmits<IEmits>();

defineProps<IProps>();
</script>
