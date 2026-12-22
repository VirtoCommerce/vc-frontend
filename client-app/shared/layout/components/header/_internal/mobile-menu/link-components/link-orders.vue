<template>
  <div class="link-orders-mobile">
    <MobileMenuLink
      :link="item"
      :format-text-function="capitalize"
      @close="$emit('close')"
      @select="$emit('selectItem')"
    >
      <template #default="{ formattedText }">
        {{ formattedText }}
      </template>
    </MobileMenuLink>

    <div
      v-if="isOrdersPage && canViewOrganizationOrders"
      class="link-orders-mobile__scopes"
      role="radiogroup"
      :aria-label="item.title"
    >
      <VcRadioButton
        v-for="scope in ORDER_SCOPES"
        :key="scope.value"
        class="link-orders-mobile__scope"
        :model-value="orderScope"
        name="mobile-menu-order-scope"
        :value="scope.value"
        :test-id-input="`mobile-menu-${scope.value}-orders-radio`"
        @change="changeScope(scope.value)"
      >
        {{ $t(scope.label) }}
      </VcRadioButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { capitalize } from "lodash-es";
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useOrderScope } from "@/shared/account/composables/useOrderScope";
import { ORDER_SCOPES } from "@/shared/account/constants";
import type { ExtendedMenuLinkType } from "@/core/types";
import type { OrderScopeType } from "@/shared/account/types";
import MobileMenuLink from "@/shared/layout/components/header/_internal/mobile-menu/mobile-menu-link.vue";

interface IProps {
  item: ExtendedMenuLinkType;
}

interface IEmits {
  (event: "close"): void;
  (event: "selectItem"): void;
}

const emit = defineEmits<IEmits>();
defineProps<IProps>();

const route = useRoute();
const { orderScope, canViewOrganizationOrders, setOrderScope } = useOrderScope();

const isOrdersPage = computed(() => route.name === "Orders");

function changeScope(scope: OrderScopeType): void {
  setOrderScope(scope);
  emit("close");
}
</script>

<style lang="scss">
.link-orders-mobile {
  &__scopes {
    // Under the row's label: past its icon and gap.
    @apply flex flex-col ps-[2.875rem];
  }

  &__scope {
    @apply py-2;
  }
}
</style>
