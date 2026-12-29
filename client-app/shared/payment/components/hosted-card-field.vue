<template>
  <div class="hosted-card-field" :class="`hosted-card-field--${provider}`">
    <VcLabel :id="labelId" required>{{ label }}</VcLabel>

    <!-- The provider SDK mounts its iframe into this element by id. -->
    <fieldset
      :id="id"
      :aria-labelledby="labelId"
      :aria-describedby="hasError ? errorId : undefined"
      class="hosted-card-field__host form-control"
      :class="{ 'hosted-card-field__host--invalid': invalid }"
    ></fieldset>

    <VcInputDetails v-if="hasError" :id="errorId" :message="errorMessage" error />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

interface IProps {
  id: string;
  label: string;
  provider: "cyber-source" | "datatrans";
  invalid?: boolean;
  errorMessage?: string;
}

const props = defineProps<IProps>();

const labelId = computed(() => `${props.id}-label`);
const errorId = computed(() => `${props.id}-error`);
const hasError = computed(() => props.invalid && !!props.errorMessage);
</script>

<style lang="scss">
@use "@/ui-kit/styles/focus-ring" as *;

.hosted-card-field {
  $cyber-source: "";
  $datatrans: "";

  &--cyber-source {
    $cyber-source: &;
  }

  &--datatrans {
    $datatrans: &;
  }

  &__host {
    --color: var(--vc-input-base-color, var(--color-primary-500));

    @apply h-11 text-base relative m-px px-3 appearance-none bg-transparent border bg-additional-50 leading-none w-full min-w-0;

    // Focus lives inside the iframe, so the host page cannot match it — the SDK's
    // focused class is the only signal, and the host carries the ring.
    #{$cyber-source} & {
      border-radius: var(--vc-input-radius, 3px);

      &.flex-microform-focused {
        @include focus-ring;
      }

      &.flex-microform-invalid {
        --color: var(--vc-input-error-color, var(--color-danger-500));

        @apply border-[--color];
      }
    }

    #{$datatrans} & {
      border-radius: var(--vc-input-radius, var(--vc-radius, 0.5rem));

      &.focused {
        @include focus-ring;
      }
    }

    &--invalid {
      --color: var(--vc-input-error-color, var(--color-danger-500));

      @apply border-[--color];
    }
  }
}
</style>
