<template>
  <li class="pending-invite">
    <span class="pending-invite__name">{{ name }}</span>

    <div class="pending-invite__actions">
      <VcButton
        size="sm"
        variant="outline"
        color="secondary"
        :aria-label="$t('shared.account.pending_invites_widget.reject_button_label', { name })"
        :disabled="disabled"
        :loading="loading"
        @click="$emit('reject')"
      >
        {{ $t("shared.account.pending_invites_widget.reject_button") }}
      </VcButton>

      <VcButton
        size="sm"
        :aria-label="$t('shared.account.pending_invites_widget.accept_button_label', { name })"
        :disabled="disabled"
        :loading="loading"
        @click="$emit('accept')"
      >
        {{ $t("shared.account.pending_invites_widget.accept_button") }}
      </VcButton>
    </div>
  </li>
</template>

<script setup lang="ts">
interface IProps {
  name?: string;
  disabled?: boolean;
  loading?: boolean;
}

interface IEmits {
  (event: "accept"): void;
  (event: "reject"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();
</script>

<style lang="scss">
.pending-invite {
  @apply flex flex-col items-start gap-3 py-3;

  &:first-child {
    @apply pt-0;
  }

  &:last-child {
    @apply pb-0;
  }

  @media (width >= theme("screens.sm")) {
    @apply flex-row items-center justify-between;
  }

  &__name {
    @apply font-bold;
  }

  &__actions {
    @apply flex shrink-0 gap-2;
  }
}
</style>
