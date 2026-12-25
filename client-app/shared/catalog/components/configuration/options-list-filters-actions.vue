<template>
  <div class="options-list-filters-actions" :class="{ 'options-list-filters-actions--spread': spread }">
    <VcButton
      class="options-list-filters-actions__reset"
      variant="outline"
      color="secondary"
      size="sm"
      data-test-id="options-list-reset-button"
      @click="emit('reset')"
    >
      {{ $t("common.buttons.reset") }}
    </VcButton>

    <VcButton
      size="sm"
      :min-width="spread ? APPLY_MIN_WIDTH : undefined"
      data-test-id="options-list-apply-button"
      @click="emit('apply')"
    >
      {{ $t("common.buttons.apply") }}
    </VcButton>
  </div>
</template>

<script setup lang="ts">
interface IEmits {
  (event: "apply"): void;
  (event: "reset"): void;
}

interface IProps {
  /** Puts Reset at the start and Apply at the end of the row, for a full-width footer. */
  spread?: boolean;
}

const emit = defineEmits<IEmits>();
defineProps<IProps>();

const APPLY_MIN_WIDTH = "6.25rem";
</script>

<style lang="scss">
.options-list-filters-actions {
  $spread: "";

  @apply flex justify-end gap-x-2;

  &--spread {
    $spread: &;

    @apply gap-x-3.5;
  }

  &__reset {
    #{$spread} & {
      @apply me-auto;
    }
  }
}
</style>
