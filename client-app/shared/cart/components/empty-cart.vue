<template>
  <VcEmptyView
    :size="size"
    icon="cart"
    :text="$t('pages.cart.empty_cart_description')"
    :description="$t('pages.cart.empty_states.empty_cart.description')"
  >
    <template #button>
      <VcButton v-if="!!continue_shopping_link" :external-link="continue_shopping_link" prepend-icon="shopping-bag">
        {{ $t("common.buttons.continue_shopping") }}
      </VcButton>

      <VcButton v-else to="/" prepend-icon="shopping-bag">
        {{ $t("common.buttons.continue_shopping") }}
      </VcButton>

      <VcButton :to="{ name: 'BulkOrder' }" variant="outline" color="secondary" prepend-icon="bulk">
        {{ $t("common.buttons.add_with_bulk_order") }}
      </VcButton>
    </template>
  </VcEmptyView>
</template>

<script setup lang="ts">
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";

interface IProps {
  size?: VcEmptyViewSizeType;
}

defineProps<IProps>();

const { getModuleSettings } = useModuleSettings(MODULE_XAPI_KEYS.MODULE_ID);

const { continue_shopping_link } = getModuleSettings({
  [MODULE_XAPI_KEYS.CONTINUE_SHOPPING_LINK]: "continue_shopping_link",
});
</script>
