<template>
  <div class="account-menu-footer">
    <VcMenuItem
      v-if="operatorLabel"
      color="secondary"
      truncate
      data-test-id="back-to-operator-row"
      @click="emit('backToOperator')"
    >
      <template #prepend>
        <span class="account-menu-footer__icon">
          <VcIcon size="sm" name="arrow-left" />
        </span>
      </template>

      <span class="account-menu-footer__label" :title="operatorLabel">{{ operatorLabel }}</span>
    </VcMenuItem>

    <VcMenuItem color="danger" truncate data-test-id="sign-out-button" @click="emit('signOut')">
      <template #prepend>
        <span class="account-menu-footer__icon account-menu-footer__icon--danger">
          <VcIcon size="sm" name="logout" />
        </span>
      </template>

      <span class="account-menu-footer__label account-menu-footer__label--danger">
        {{ $t("shared.layout.header.link_logout") }}
      </span>
    </VcMenuItem>
  </div>
</template>

<script setup lang="ts">
interface IEmits {
  (event: "signOut"): void;
  (event: "backToOperator"): void;
}

interface IProps {
  operatorLabel?: string;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();
</script>

<style lang="scss">
.account-menu-footer {
  --vc-menu-item-radius: var(--vc-radius);

  @apply flex flex-col border-t border-neutral-200 pt-3;

  &__icon {
    // No box of its own: it only passes a design's icon colour on, and the row lays the icon out.
    @apply contents;
  }

  &__label {
    // The row's 20px content line: the row clips its truncated content, and a 14px line would cut the descenders.
    @apply leading-5;
  }
}
</style>
