<template>
  <div ref="root" class="payment-method-option" tabindex="-1">
    <VcImage :src="method.logoUrl" alt="" class="payment-method-option__logo" lazy />

    <div :id="nameId" class="payment-method-option__name">
      {{ method.name }}
    </div>

    <div class="payment-method-option__action">
      <VcIcon
        v-if="selected"
        :size="24"
        :label="$t('shared.checkout.payment_method_modal.selected_label')"
        color="--color-success-600"
        name="circle-check"
      />

      <VcButton
        v-else
        :id="selectId"
        :aria-labelledby="`${selectId} ${nameId}`"
        variant="outline"
        size="sm"
        class="payment-method-option__select"
        @click="select"
      >
        {{ $t("shared.checkout.payment_method_modal.select_button") }}
      </VcButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, useTemplateRef } from "vue";
import { useComponentId } from "@/ui-kit/composables";
import type { PaymentMethodType } from "@/core/api/graphql/types";

interface IProps {
  method: PaymentMethodType;
  selected?: boolean;
}

interface IEmits {
  (event: "select"): void;
}

const emit = defineEmits<IEmits>();
const props = defineProps<IProps>();

const componentId = useComponentId("payment-method-option");
const nameId = `${componentId}-name`;
const selectId = `${componentId}-select`;
const root = useTemplateRef<HTMLElement>("root");

// The tick replaces the focused Select button, so focus moves to the option instead of dropping out of the dialog.
async function select(): Promise<void> {
  emit("select");
  await nextTick();

  if (props.selected) {
    root.value?.focus();
  }
}
</script>

<style lang="scss">
.payment-method-option {
  @apply flex items-center justify-between gap-x-4 px-5 py-6;

  @media (width >= theme("screens.lg")) {
    @apply py-4;
  }

  &__logo {
    @apply size-10;
  }

  &__name {
    @apply grow overflow-hidden text-ellipsis;
  }

  &__action {
    @apply flex w-20 items-center justify-end;

    @media (width >= theme("screens.lg")) {
      @apply justify-center;
    }
  }

  &__select {
    @apply flex-none;
  }
}
</style>
