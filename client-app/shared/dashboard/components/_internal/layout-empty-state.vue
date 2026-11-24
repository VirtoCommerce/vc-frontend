<template>
  <VcEmptyView class="layout-empty-state" size="lg" icon="dashboard-hidden">
    <template #text>
      <h2>{{ t("shared.dashboard.empty.title") }}</h2>
    </template>

    <template #description>
      <i18n-t keypath="shared.dashboard.empty.text" scope="global">
        <template #hidden>
          <b class="layout-empty-state__em">{{ t("shared.dashboard.empty.hidden") }}</b>
        </template>

        <template #edit>
          <b class="layout-empty-state__em">{{ t("shared.dashboard.edit") }}</b>
        </template>
      </i18n-t>
    </template>

    <template #button>
      <VcButton
        prepend-icon="rotate-ccw"
        data-layout-restore
        :loading="restoring"
        :disabled="disabled"
        @click="$emit('restore')"
      >
        {{ t("shared.dashboard.empty.restore") }}
      </VcButton>

      <VcButton
        variant="outline"
        color="secondary"
        prepend-icon="adjustments"
        data-layout-empty-edit
        :disabled="disabled || restoring"
        @click="$emit('edit')"
      >
        {{ t("shared.dashboard.edit") }}
      </VcButton>
    </template>
  </VcEmptyView>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

interface IProps {
  /** The restore write is in flight. */
  restoring?: boolean;
  /** The layout cannot be edited right now (e.g. its read failed), so neither action would do anything. */
  disabled?: boolean;
}

interface IEmits {
  (event: "restore" | "edit"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();
const { t } = useI18n();
</script>

<style lang="scss">
.layout-empty-state {
  @apply mx-auto w-full max-w-xl;

  &__em {
    @apply font-bold text-neutral-900;
  }
}
</style>
