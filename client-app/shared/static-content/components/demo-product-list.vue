<template>
  <div class="demo-product-list-block" :class="background">
    <div class="demo-product-list-block__container">
      <h2 class="demo-product-list-block__title">{{ title }}</h2>

      <VcMarkdownRender v-if="content" :src="content" class="demo-product-list-block__content" />
    </div>

    <div class="demo-product-list-block__list">
      <template v-for="(item, index) in products" :key="index">
        <div v-if="item.product" class="demo-product-list-block__item">
          <VcImage
            :src="item.product.imgSrc"
            :alt="item.product.name"
            size-suffix="md"
            class="demo-product-list-block__image"
          />

          <div class="demo-product-list-block__info">
            <div class="demo-product-list-block__name">{{ item.product.name }}</div>

            <div class="demo-product-list-block__price">{{ item.product.prices[0].list.formattedAmount }}</div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
interface IProps {
  background?: string;
  title?: string;
  content?: string;
  products: Array<{
    product: {
      id: string;
      code: string;
      name: string;
      imgSrc: string;
      prices: Array<{
        currency: string;
        list: {
          formattedAmount: string;
        };
      }>;
    };
  }>;
}

defineProps<IProps>();
</script>

<style lang="scss">
.demo-product-list-block {
  @apply pb-16 pt-6;

  // The background is a class name that comes from page builder content.
  &.bg-neutral-800 {
    @apply text-additional-50;
  }

  li {
    list-style-position: inside;
  }

  &__container {
    @apply mx-auto w-full max-w-screen-2xl px-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }
  }

  &__title {
    @apply mb-4 text-center text-2xl;
  }

  &__content {
    @apply my-12 text-center text-lg;
  }

  &__list {
    @apply flex flex-row justify-center gap-x-4;
  }

  &__item {
    @apply flex w-48 flex-col;
  }

  &__image {
    --vc-image-object-fit: cover;

    @apply size-full select-none rounded;
  }

  &__info {
    @apply flex flex-row gap-x-4;
  }

  &__name {
    @apply grow truncate;
  }

  &__price {
    @apply whitespace-nowrap;
  }
}
</style>
