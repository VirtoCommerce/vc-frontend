<template>
  <VcItemCard
    class="wishlist-mobile-card"
    data-test-id="wishlist-card"
    :title="list.name"
    :to="{ name: 'ListDetails', params: { listId: list.id } }"
    :description="list.description"
    :meta="meta"
  >
    <template v-if="isEditable" #actions>
      <WishlistDropdownMenu
        compact
        :aria-label="$t('common.labels.actions_for', { name: list.name })"
        :shareable="isShareable"
        :removable="isRemovable"
        @edit="$emit('settings')"
        @share="$emit('share')"
        @remove="$emit('remove')"
      />
    </template>

    <template #status>
      <VcChip color="warning" variant="outline" size="sm" rounded :nowrap="false">
        {{ $t("shared.wishlists.list_card.items_count", { n: $n(list.itemsCount ?? 0) }, list.itemsCount ?? 0) }}
      </VcChip>

      <WishlistStatus v-if="sharingSetting" :sharing-setting="sharingSetting" chip />
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useWishlistAccess } from "../composables/useWishlistAccess";
import WishlistDropdownMenu from "./wishlist-dropdown-menu.vue";
import WishlistStatus from "./wishlist-status.vue";
import type { WishlistType } from "@/core/api/graphql/types";

interface IEmits {
  (event: "settings"): void;
  (event: "share"): void;
  (event: "remove"): void;
}

interface IProps {
  list: WishlistType;
}

defineEmits<IEmits>();

const props = defineProps<IProps>();

const { t, d } = useI18n();
const { isEditable, isRemovable, isShareable, sharingSetting } = useWishlistAccess(() => props.list);

const meta = computed<VcItemCardMetaType[]>(() => [
  {
    icon: "history",
    text: t("shared.wishlists.list_card.last_modified_label", { date: d(props.list.modifiedDate, "short") }),
  },
]);
</script>
