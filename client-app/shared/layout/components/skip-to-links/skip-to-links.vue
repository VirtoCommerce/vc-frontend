<template>
  <span ref="backToTop" class="skip-to-links__target" tabindex="-1" />

  <ul class="skip-to-links">
    <li class="skip-to-links__item">
      <a ref="skip-to-links__link" href="#main-content" class="skip-link">{{
        $t("common.links.skip_to_main_content")
      }}</a>
    </li>

    <li v-if="withFooter" class="skip-to-links__item">
      <a ref="skip-to-links__link" href="#footer" class="skip-link">{{ $t("common.links.skip_to_footer") }}</a>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";

interface IProps {
  withFooter?: boolean;
}

withDefaults(defineProps<IProps>(), { withFooter: true });

const route = useRoute();
const backToTop = ref<HTMLElement | null>(null);

watch(
  () => route.path,
  () => {
    backToTop.value?.focus();
  },
);

onMounted(() => {
  backToTop.value?.focus();
});
</script>

<style lang="scss">
.skip-to-links {
  @apply fixed left-0 z-50 flex h-10 w-full justify-start opacity-0 bg-primary-50 items-center divide-x-2 text-base text-neutral-800 -top-10 pointer-events-none;

  &__target {
    &:focus-visible {
      outline: none;
    }
  }

  &__item {
    @apply whitespace-nowrap grow text-center;
  }

  &:has(.skip-link:focus) {
    @apply opacity-100 top-0 pointer-events-auto;
  }
}
</style>
