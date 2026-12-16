<template>
  <ul class="default-menu">
    <li v-for="item in items" :key="item.title">
      <ExtensionPoint
        category="mobileMenu"
        :name="item.id"
        :item="item"
        @close="$emit('close')"
        @select-item="$emit('selectItem', item)"
      >
        <template #default="{ extensionProps }">
          <MobileMenuLink
            :link="item"
            :count="toValue(extensionProps?.count)"
            :format-text-function="capitalize"
            class="default-menu__link"
            @close="$emit('close')"
            @select="$emit('selectItem', item)"
          >
            <template #default="{ formattedText }">
              {{ formattedText }}
            </template>
          </MobileMenuLink>
        </template>
      </ExtensionPoint>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { capitalize } from "lodash-es";
import { toValue } from "vue";
import type { ExtendedMenuLinkType } from "@/core/types";
import MobileMenuLink from "@/shared/layout/components/header/_internal/mobile-menu/mobile-menu-link.vue";

defineEmits<IEmits>();

defineProps<IProps>();

interface IProps {
  items: ExtendedMenuLinkType[];
}

interface IEmits {
  (event: "close"): void;
  (event: "selectItem", item: ExtendedMenuLinkType): void;
}
</script>

<style lang="scss">
.default-menu {
  @apply mt-4 flex grow flex-col gap-y-2;

  &__link {
    @apply py-1 text-lg;
  }
}
</style>
