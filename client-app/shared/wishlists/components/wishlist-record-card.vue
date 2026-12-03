<template>
  <VcRecordCard
    class="wishlist-record-card"
    data-test-id="wishlist-card"
    :title="list.name"
    :to="{ name: 'ListDetails', params: { listId: list.id } }"
    :description="list.description"
    :meta="meta"
  >
    <template v-if="isEditable" #actions>
      <WishlistDropdownMenu
        :shareable="isShareable"
        :removable="isRemovable"
        compact
        @edit="$emit('settings', $event)"
        @share="$emit('share', $event)"
        @remove="$emit('remove', $event)"
      />
    </template>

    <template #status>
      <VcChip color="warning" variant="outline" size="sm" rounded nowrap>
        {{ itemsCountText }}
      </VcChip>

      <WishlistStatus v-if="hasSharingStatus && list.sharingSetting" :sharing-setting="list.sharingSetting" chip />
    </template>
  </VcRecordCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useWishlistAccess } from "../composables/useWishlistAccess";
import WishlistDropdownMenu from "./wishlist-dropdown-menu.vue";
import WishlistStatus from "./wishlist-status.vue";
import type { WishlistType } from "@/core/api/graphql/types";

interface IEmits {
  (event: "settings", triggerElement?: HTMLElement): void;
  (event: "share", triggerElement?: HTMLElement): void;
  (event: "remove", triggerElement?: HTMLElement): void;
}

interface IProps {
  list: WishlistType;
}

defineEmits<IEmits>();

const props = defineProps<IProps>();

const { t, d } = useI18n();
const { isEditable, isRemovable, isShareable, hasSharingStatus } = useWishlistAccess(() => props.list);

const itemsCountText = computed(() => t("shared.wishlists.list_card.items_count", props.list.itemsCount ?? 0));

const meta = computed<VcRecordCardMetaItemType[]>(() =>
  props.list.modifiedDate
    ? [
        {
          icon: "history",
          label: t("shared.wishlists.list_card.last_modified"),
          text: d(props.list.modifiedDate, "short"),
        },
      ]
    : [],
);
</script>
