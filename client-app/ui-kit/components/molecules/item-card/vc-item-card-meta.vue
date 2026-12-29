<template>
  <span class="vc-item-card-meta">
    <VcIcon v-if="item.icon" class="vc-item-card-meta__icon" :name="item.icon" />

    <span class="vc-item-card-meta__text">
      <span v-if="item.hiddenLabel" class="vc-item-card-meta__label">{{ item.hiddenLabel }}</span>
      {{ item.text }}
    </span>
  </span>
</template>

<script setup lang="ts">
import VcIcon from "@/ui-kit/components/atoms/icon/vc-icon.vue";

interface IProps {
  item: VcItemCardMetaType;
}

defineProps<IProps>();
</script>

<style lang="scss" src="./vc-item-card-meta.scss"></style>
