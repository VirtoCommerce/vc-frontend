<template>
  <div v-if="canViewOrganizationOrders" class="orders-scope-switch">
    <VcTabSwitch
      :model-value="orderScope"
      value="organization"
      icon="case"
      class="orders-scope-switch__tab"
      :label="$t('common.buttons.all_orders')"
      @change="setOrderScope('organization')"
    />

    <VcTabSwitch
      :model-value="orderScope"
      value="private"
      icon="user"
      class="orders-scope-switch__tab"
      :label="$t('common.buttons.my_orders')"
      @change="setOrderScope('private')"
    />
  </div>
</template>

<script setup lang="ts">
import { useOrderScope } from "../../composables/useOrderScope";

const { orderScope, canViewOrganizationOrders, setOrderScope } = useOrderScope();
</script>

<style lang="scss">
.orders-scope-switch {
  @apply flex w-full shrink-0 gap-2;

  @media (width >= theme("screens.sm")) {
    @apply w-auto;
  }

  // From md the account menu shows the scope, next to the page.
  @media (width >= theme("screens.md")) {
    @apply hidden;
  }

  &__tab {
    @apply flex-1;

    @media (width >= theme("screens.sm")) {
      @apply flex-none;
    }
  }
}
</style>
