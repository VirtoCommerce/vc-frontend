<template>
  <VcContainer :has-bg-image="false">
    <VcEmptyView size="xl" icon="registration-completed" :description="$t('pages.welcome.description')">
      <template #text>
        <h1>{{ $t("pages.welcome.title") }}</h1>
      </template>

      <template #button>
        <VcButton to="/">
          {{ $t("common.buttons.home") }}
        </VcButton>
      </template>
    </VcEmptyView>
  </VcContainer>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { usePageHead } from "@/core/composables";
const { t } = useI18n();

usePageHead({
  title: t("pages.welcome.meta.title"),
});
</script>
