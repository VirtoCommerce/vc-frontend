<template>
  <div class="created">
    <div>{{ $t("common.labels.created_date") }}</div>

    <div class="created__date">{{ $d(new Date()) }}</div>
  </div>
</template>

<style lang="scss">
.created {
  @apply hidden text-end text-xs text-neutral-600;

  @media print {
    @apply block;
  }

  &__date {
    @apply font-bold text-neutral-950;
  }
}
</style>
