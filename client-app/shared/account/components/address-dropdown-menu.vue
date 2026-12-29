<template>
  <VcActionMenu :placement="placement" :aria-label="ariaLabel">
    <template v-if="!compact" #trigger="{ triggerProps }">
      <VcButton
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

    <VcMenuItem color="secondary" @click="editAddress">
      <VcIcon name="edit" />

      <span>{{ $t("common.buttons.edit") }}</span>
    </VcMenuItem>

    <VcMenuItem v-if="isCorporateMember" color="secondary" @click="$emit('toggleFavorite')">
      <VcIcon name="whishlist" />

      <span>
        {{
          address.isFavorite
            ? $t("pages.company.info.remove_from_favorites")
            : $t("pages.company.info.add_to_favorites")
        }}
      </span>
    </VcMenuItem>

    <VcMenuItem
      :title="address.isDefault ? $t('pages.company.info.address_not_delete_message') : undefined"
      :disabled="address.isDefault"
      color="secondary"
      @click="deleteAddress"
    >
      <VcIcon :color="address.isDefault ? undefined : 'danger'" name="delete-2" />

      <span>{{ $t("common.buttons.delete") }}</span>
    </VcMenuItem>
  </VcActionMenu>
</template>

<script setup lang="ts">
import { toRefs } from "vue";
import { useUser } from "@/shared/account/composables/useUser";
import type { MemberAddressType } from "@/core/api/graphql/types";

interface IEmit {
  (event: "edit"): void;
  (event: "delete"): void;
  (event: "toggleFavorite"): void;
}

export interface IProps {
  address: MemberAddressType;
  placement?: VcPopoverPlacementType;
  /** The ⋮ button of a mobile card in place of the cog button. */
  compact?: boolean;
  /** Names the button and the menu; in a card, include the record's name. Default: "Actions", translated. */
  ariaLabel?: string;
}

const emit = defineEmits<IEmit>();
const props = withDefaults(defineProps<IProps>(), {
  placement: "bottom-end",
});

const { address, placement } = toRefs(props);
const { isCorporateMember } = useUser();

const editAddress = () => {
  emit("edit");
};

const deleteAddress = () => {
  if (address.value.isDefault) {
    return;
  }
  emit("delete");
};
</script>
