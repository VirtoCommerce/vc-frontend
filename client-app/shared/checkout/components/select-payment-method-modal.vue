<template>
  <VcModal :title="$t('shared.checkout.payment_method_modal.title')" class="select-payment-method-modal">
    <template #actions="{ close }">
      <VcButton variant="outline" color="secondary" @click="close">
        {{ $t("shared.checkout.payment_method_modal.cancel_button") }}
      </VcButton>

      <VcButton
        class="select-payment-method-modal__submit"
        @click="
          $emit('result', selectedMethod);
          close();
        "
      >
        {{ $t("shared.checkout.payment_method_modal.ok_button") }}
      </VcButton>
    </template>

    <div class="select-payment-method-modal__methods">
      <PaymentMethodOption
        v-for="method in availableMethods"
        :key="method.code"
        :method="method"
        :selected="method.code === selectedMethod?.code"
        @select="setMethod(method)"
      />
    </div>
  </VcModal>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import PaymentMethodOption from "./payment-method-option.vue";
import type { PaymentMethodType } from "@/core/api/graphql/types";

interface IEmits {
  (event: "result", value?: PaymentMethodType): void;
}

defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  availableMethods: () => [],
});

interface IProps {
  currentMethodCode?: string;
  availableMethods?: PaymentMethodType[];
  onResult?: () => undefined;
}

const availableMethods = computed(() => props.availableMethods);
const currentMethodCode = computed(() => props.currentMethodCode);

const currentMethod = availableMethods.value.find((item) => item.code === currentMethodCode.value);
const selectedMethod = ref(currentMethod);

function setMethod(method: PaymentMethodType): void {
  selectedMethod.value = method;
}
</script>

<style lang="scss">
.select-payment-method-modal {
  &__submit {
    @apply ms-auto;
  }

  &__methods {
    @apply divide-y rounded border;
  }
}
</style>
