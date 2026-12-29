<template>
  <div class="design-scene">
    <div class="design-scene__header">
      <AppLogo class="design-scene__logo" data-test-id="design-scene-logo" />

      <div class="design-scene__links">
        <BottomHeaderLink v-for="link in links" :key="link.id" :link="link">
          {{ link.title }}
        </BottomHeaderLink>
      </div>

      <BottomHeaderLink :link="cartLink" :count="QUANTITY">
        {{ cartLink.title }}
      </BottomHeaderLink>
    </div>

    <div class="design-scene__body">
      <VcProductCard class="design-scene__card" data-test-id="design-scene-card" border>
        <template #media>
          <VcProductImage :alt="productName" :lazy="false" data-test-id="design-scene-image" />
        </template>

        <VcProductTitle :title="productName" lines-number="1" data-test-id="design-scene-title" />

        <VcProductPrice :actual-price="actualPrice" :list-price="listPrice" data-test-id="design-scene-price" />

        <VcProductButton
          :button-text="$t('ui_kit.buttons.add_to_cart')"
          variant="solid"
          data-test-id="design-scene-button"
        />
      </VcProductCard>

      <div class="design-scene__aside">
        <VcTypography tag="div" variant="h1">
          {{ $t("common.links.catalog") }}
        </VcTypography>

        <VcWidget :title="$t('common.titles.order_summary')" size="sm" data-test-id="design-scene-widget">
          <div class="design-scene__totals">
            <div class="design-scene__total">
              <span>{{ $t("common.labels.subtotal") }}</span>

              <VcPriceDisplay :value="subtotal" />
            </div>

            <div class="design-scene__total">
              <span>{{ $t("common.labels.discount") }}</span>

              <VcPriceDisplay :value="discount" />
            </div>

            <div class="design-scene__total design-scene__total--main">
              <span>{{ $t("common.labels.total") }}</span>

              <VcPriceDisplay :value="total" />
            </div>
          </div>

          <template #footer>
            <div class="design-scene__buttons">
              <VcButton size="sm">
                {{ $t("common.buttons.go_to_checkout") }}
              </VcButton>

              <VcButton size="sm" variant="outline" color="secondary">
                {{ $t("ui_kit.buttons.see_more") }}
              </VcButton>
            </div>
          </template>
        </VcWidget>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { ExtendedMenuLinkType } from "@/core/types";
import AppLogo from "@/shared/layout/components/app-logo/app-logo.vue";
import BottomHeaderLink from "@/shared/layout/components/header/_internal/bottom-header-link.vue";

const ACTUAL_PRICE = 129;
const LIST_PRICE = 159;
const QUANTITY = 2;

const { t, n } = useI18n();

const links = computed<ExtendedMenuLinkType[]>(() => [
  { id: "home", title: t("common.links.home") },
  { id: "catalog", title: t("common.links.catalog") },
  { id: "contact-us", title: t("common.links.contact_us") },
]);
const cartLink = computed<ExtendedMenuLinkType>(() => ({ id: "cart", title: t("common.links.cart"), icon: "cart-2" }));
const productName = computed(() => t("ui_kit.labels.product"));
const actualPrice = computed(() => toMoney(ACTUAL_PRICE));
const listPrice = computed(() => toMoney(LIST_PRICE));
const subtotal = computed(() => toMoney(LIST_PRICE * QUANTITY));
const discount = computed(() => toMoney((ACTUAL_PRICE - LIST_PRICE) * QUANTITY));
const total = computed(() => toMoney(ACTUAL_PRICE * QUANTITY));

function toMoney(amount: number) {
  return { amount, formattedAmount: n(amount, "currency") };
}
</script>

<style lang="scss">
// Laid out at 640px and zoomed to 480px, the width of the design gallery's 3:2 frame, whose 320px all of it must fit.
.design-scene {
  --app-logo-bg-color: var(--header-bottom-bg-color);

  @apply flex min-h-[427px] w-[40rem] flex-col bg-[var(--vc-frame-bg-color,var(--body-bg-color))] [zoom:0.75];

  &__header {
    @apply flex items-center gap-5 bg-[--header-bottom-bg-color] px-5 py-2 text-[--header-bottom-text-color];
  }

  &__logo {
    --vc-image-object-fit: contain;

    @apply h-8 max-w-40 flex-none;
  }

  &__links {
    @apply -mx-2 flex min-w-0 grow items-center;
  }

  &__body {
    @apply flex items-start gap-5 px-5 py-3;
  }

  &__card {
    @apply w-[10.5rem] flex-none;
  }

  &__aside {
    @apply flex min-w-0 grow flex-col gap-4;
  }

  &__totals {
    @apply flex flex-col gap-2 text-sm;
  }

  &__total {
    @apply flex justify-between gap-3;

    &--main {
      @apply text-base font-bold;
    }
  }

  &__buttons {
    @apply flex gap-3;
  }
}
</style>
