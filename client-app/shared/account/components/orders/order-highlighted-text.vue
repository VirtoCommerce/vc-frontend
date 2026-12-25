<template>
  <span class="order-highlighted-text">
    <template v-for="(segment, index) in segments" :key="index">
      <mark v-if="segment.matched" class="order-highlighted-text__match">{{ segment.text }}</mark>

      <template v-else>{{ segment.text }}</template>
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { shortenTextBeforeMatch, splitTextByKeyword } from "@/core/utilities";

interface IProps {
  text: string;
  keyword?: string;
}

const props = defineProps<IProps>();

const segments = computed(() => shortenTextBeforeMatch(splitTextByKeyword(props.text, props.keyword ?? "")));
</script>

<style lang="scss">
.order-highlighted-text {
  &__match {
    @apply bg-warning-100 text-inherit;
  }
}
</style>
