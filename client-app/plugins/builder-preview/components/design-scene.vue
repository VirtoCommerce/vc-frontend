<template>
  <div class="design-scene">
    <div class="design-scene__header">
      <span class="design-scene__logo" />

      <div class="design-scene__links">
        <BottomHeaderLink v-for="link in links" :key="link.id" :link="link">
          {{ link.title }}
        </BottomHeaderLink>
      </div>

      <BottomHeaderLink :link="cartLink" :count="2">
        {{ cartLink.title }}
      </BottomHeaderLink>
    </div>

    <div class="design-scene__body">
      <VcProductCard class="design-scene__card" border>
        <template #media>
          <VcProductImage :alt="productName" :lazy="false" />
        </template>

        <VcProductTitle :title="productName" lines-number="2" fix-height />

        <VcProductPrice :actual-price="actualPrice" :list-price="listPrice" />

        <VcButton full-width>
          {{ $t("ui_kit.buttons.add_to_cart") }}
        </VcButton>
      </VcProductCard>

      <VcButton variant="outline" color="secondary">
        {{ $t("ui_kit.buttons.see_more") }}
      </VcButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { ExtendedMenuLinkType } from "@/core/types";
import BottomHeaderLink from "@/shared/layout/components/header/_internal/bottom-header-link.vue";

const ACTUAL_PRICE = 129;
const LIST_PRICE = 159;

const { t, n } = useI18n();

const links = computed<ExtendedMenuLinkType[]>(() => [
  { id: "home", title: t("common.links.home") },
  { id: "catalog", title: t("common.links.catalog") },
  { id: "contact-us", title: t("common.links.contact_us") },
]);
const cartLink = computed<ExtendedMenuLinkType>(() => ({ id: "cart", title: t("common.links.cart"), icon: "cart-2" }));
const productName = computed(() => t("ui_kit.labels.product"));
const actualPrice = computed(() => ({ amount: ACTUAL_PRICE, formattedAmount: n(ACTUAL_PRICE, "currency") }));
const listPrice = computed(() => ({ amount: LIST_PRICE, formattedAmount: n(LIST_PRICE, "currency") }));
</script>

<style lang="scss">
.design-scene {
  @apply flex w-[40rem] flex-col bg-additional-50;

  &__header {
    @apply flex items-center gap-5 bg-[--header-bottom-bg-color] px-5 py-3 text-[--header-bottom-text-color];
  }

  &__logo {
    @apply h-8 w-28 rounded bg-neutral-200;
  }

  &__links {
    @apply -mx-2 flex grow items-center;
  }

  &__body {
    @apply flex items-start gap-5 p-5;
  }

  &__card {
    @apply w-56;
  }
}
</style>
