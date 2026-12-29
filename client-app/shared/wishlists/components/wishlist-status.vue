<template>
  <VcChip
    v-if="chip"
    class="wishlist-status"
    :color="isPrivate ? 'neutral' : 'success'"
    variant="outline"
    size="sm"
    rounded
    :nowrap="false"
    :icon="icon"
  >
    {{ statusText }}
  </VcChip>

  <div v-else class="wishlist-status wishlist-status--text" :class="{ 'wishlist-status--private': isPrivate }">
    <VcIcon :size="16" class="wishlist-status__icon" :name="icon" />

    <span>{{ statusText }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { WishlistScopeType } from "@/core/api/graphql/types";
import { useWishlistSharingScopes } from "../composables/useWishlistSharingScopes";
import type { SharingSettingType } from "@/core/api/graphql/types";

interface IProps {
  sharingSetting: SharingSettingType;
  /** A chip for a mobile card. Without it: an icon and plain text. */
  chip?: boolean;
}

const props = defineProps<IProps>();

const { t } = useI18n();
const { getSharingScope } = useWishlistSharingScopes();

const isPrivate = computed(() => props.sharingSetting.scope === WishlistScopeType.Private);
const icon = computed(() => (isPrivate.value ? "lock-closed" : "users"));

// Targets come back for the owner of a targeted scope and for nobody else.
const recipientCount = computed(() => props.sharingSetting.targets?.length ?? 0);

const statusKey = computed(() => {
  if (isPrivate.value) {
    return "shared.wishlists.status.private";
  }

  // A scope published to a single target reads differently for its owner than the generic "Shared".
  const contributed = getSharingScope(props.sharingSetting.scope)?.statusKey;

  if (props.sharingSetting.isOwner && contributed) {
    return contributed;
  }

  return props.sharingSetting.isOwner || props.sharingSetting.scope === WishlistScopeType.Organization
    ? "shared.wishlists.status.shared"
    : "shared.wishlists.status.shared_with_me";
});

// The count is always passed, zero included: a named `count` is what picks the plural form, and `t(key)` without it
// resolves to the singular, so a scope left with no recipients would otherwise read "Shared with 1 customer".
const statusText = computed(() => t(statusKey.value, { count: recipientCount.value }));
</script>

<style lang="scss">
.wishlist-status {
  $private: "";

  &--private {
    $private: &;
  }

  &--text {
    @apply flex items-center gap-1.5;
  }

  &__icon {
    --vc-icon-color: theme("colors.primary.DEFAULT");

    #{$private} & {
      --vc-icon-color: theme("colors.info.700");
    }
  }
}
</style>
