<template>
  <div class="hidden text-end text-xs text-neutral-600 print:block">
    <div>{{ $t("common.labels.created_date") }}</div>

    <div class="font-bold text-neutral-950">{{ $d(new Date()) }}</div>
  </div>
</template>
