<template>
  <PushMessages class="push-messages-mobile">
    <template #trigger="{ totalCount, unreadCount, triggerProps }">
      <button
        type="button"
        v-bind="triggerProps"
        :aria-label="getCountLabel($t('push_messages.alerts'), unreadCount)"
        class="push-messages-mobile__trigger"
      >
        <transition :name="unreadCount ? 'shake' : ''" mode="out-in">
          <VcIcon :key="totalCount" class="push-messages-mobile__icon" name="notification-v2" :size="24" />
        </transition>

        <HeaderBadge :count="unreadCount" dot />
      </button>
    </template>
  </PushMessages>
</template>

<script lang="ts" setup>
import { HeaderBadge, useHeaderCountLabel } from "@/shared/layout";
import PushMessages from "./push-messages.vue";

const { getCountLabel } = useHeaderCountLabel();
</script>

<style lang="scss">
.push-messages-mobile {
  &__trigger {
    @apply relative;
  }

  &__icon {
    --vc-icon-color: theme("colors.primary.500");
  }
}
</style>
