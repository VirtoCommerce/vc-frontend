<template>
  <AccountNavigationItem class="link-orders" :item="item">
    <div v-if="isOrdersPage && canViewOrganizationOrders" class="link-orders__wrapper">
      <VcMenuItem
        v-for="scope in SCOPES"
        :key="scope.value"
        :active="orderScope === scope.value"
        class="link-orders__item"
        size="xs"
        color="secondary"
        :data-test-id="`account-menu-${scope.value}-orders-button`"
        @click="setOrderScope(scope.value)"
      >
        <template #prepend>
          <VcIcon size="xs" name="minus" />
        </template>

        {{ $t(scope.label) }}
      </VcMenuItem>
    </div>
  </AccountNavigationItem>
</template>

<script setup lang="ts">
import { computed, toRef } from "vue";
import { useRoute } from "vue-router";
import { useOrderScope } from "@/shared/account/composables/useOrderScope";
import type { ExtendedMenuLinkType } from "@/core/types";
import type { OrderScopeType } from "@/shared/account/types";
import AccountNavigationItem from "@/shared/account/components/account-navigation-item.vue";

interface IProps {
  item: ExtendedMenuLinkType;
}

const props = defineProps<IProps>();

const SCOPES: { value: OrderScopeType; label: string }[] = [
  { value: "organization", label: "common.buttons.all_orders" },
  { value: "private", label: "common.buttons.my_orders" },
];

const item = toRef(props, "item");

const route = useRoute();
const { orderScope, canViewOrganizationOrders, setOrderScope } = useOrderScope();

const isOrdersPage = computed(() => route.name === "Orders");
</script>

<style lang="scss">
.link-orders {
  &__wrapper {
    @apply py-2 pr-2 pl-2.5 space-y-0.5;
  }

  &__item {
    @apply rounded;
  }
}
</style>
