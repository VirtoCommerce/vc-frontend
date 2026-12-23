<template>
  <!-- Stays mounted: a live region inserted together with its text may go unannounced. The compact form has none,
       both forms are on the cart page at once. -->
  <span v-if="!compact" class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</span>

  <div
    v-if="firstItem"
    v-bind="$attrs"
    class="checkout-checklist"
    :class="{ 'checkout-checklist--compact': compact }"
    :data-test-id="compact ? 'sticked-checkout-checklist' : 'checkout-checklist'"
  >
    <template v-if="compact">
      <VcIcon name="circle-alert" :size="16" />

      <span
        :id="getLabelId(firstItem.name)"
        class="checkout-checklist__summary"
        :title="$t(LABEL_KEYS[firstItem.name])"
      >
        <span v-if="moreCount === 0" class="checkout-checklist__label">{{ $t(LABEL_KEYS[firstItem.name]) }}</span>

        <i18n-t v-else keypath="shared.checkout.checklist.label_and_more" :plural="moreCount" scope="global">
          <template #label>
            <span class="checkout-checklist__label">{{ $t(LABEL_KEYS[firstItem.name]) }}</span>
          </template>

          <template #count>{{ moreCount }}</template>
        </i18n-t>
      </span>

      <a
        :href="`#${firstItem.targetId}`"
        :aria-describedby="getLabelId(firstItem.name)"
        class="checkout-checklist__link"
        data-test-id="sticked-checkout-checklist-link"
        @click.prevent="goToTarget(firstItem.targetId)"
      >
        {{ $t(LINK_KEYS[firstItem.name]) }}
      </a>
    </template>

    <template v-else>
      <div :id="headingId" class="checkout-checklist__heading">
        {{ $t("shared.checkout.checklist.heading") }}
      </div>

      <ul class="checkout-checklist__list" :aria-labelledby="headingId">
        <li v-for="item in items" :key="item.name" class="checkout-checklist__item">
          <VcIcon name="circle-alert" :size="16" />

          <div class="checkout-checklist__content">
            <span
              :id="getLabelId(item.name)"
              class="checkout-checklist__label"
              :data-test-id="`checkout-checklist-${kebabCase(item.name)}-label`"
            >
              {{ $t(LABEL_KEYS[item.name]) }}
            </span>

            <a
              :href="`#${item.targetId}`"
              :aria-describedby="getLabelId(item.name)"
              class="checkout-checklist__link"
              :data-test-id="`checkout-checklist-${kebabCase(item.name)}-link`"
              @click.prevent="goToTarget(item.targetId)"
            >
              {{ $t(LINK_KEYS[item.name]) }}
            </a>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup lang="ts">
import { kebabCase } from "lodash-es";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useCheckoutChecklist } from "@/shared/checkout/composables/useCheckoutChecklist";
import { useComponentId } from "@/ui-kit/composables";
import { FOCUSABLE_CONTENT_SELECTOR, isElementShown, showFocusZone } from "@/ui-kit/utilities";
import type { CheckoutChecklistItemNameType } from "@/shared/checkout/composables/useCheckoutChecklist";

interface IProps {
  /** One line: the first missing item and how many more are left. */
  compact?: boolean;
}

defineOptions({ inheritAttrs: false });

defineProps<IProps>();

const LABEL_KEYS: Record<CheckoutChecklistItemNameType, string> = {
  noItems: "shared.checkout.checklist.labels.no_items",
  itemIssues: "shared.checkout.checklist.labels.item_issues",
  shippingAddress: "shared.checkout.shipping_details_section.labels.shipping_address",
  pickupPoint: "shared.checkout.shipping_details_section.labels.pickup_point",
  shippingMethod: "shared.checkout.shipping_details_section.labels.shipping_method",
  billingAddress: "shared.checkout.billing_details_section.labels.billing_address",
  paymentMethod: "shared.checkout.billing_details_section.labels.payment_method",
  paymentCard: "shared.checkout.billing_details_section.payment_card",
  loyaltyIssues: "shared.checkout.checklist.labels.loyalty_issues",
};

const LINK_KEYS: Record<CheckoutChecklistItemNameType, string> = {
  noItems: "shared.checkout.checklist.links.select_items",
  itemIssues: "shared.checkout.checklist.links.review_items",
  shippingAddress: "shared.checkout.checklist.links.select_address",
  pickupPoint: "shared.checkout.checklist.links.choose_pickup_point",
  shippingMethod: "shared.checkout.checklist.links.choose_method",
  billingAddress: "shared.checkout.checklist.links.select_address",
  paymentMethod: "shared.checkout.checklist.links.choose_method",
  paymentCard: "shared.checkout.checklist.links.enter_card_details",
  loyaltyIssues: "shared.checkout.checklist.links.see_details",
};

const { t } = useI18n();
const { items } = useCheckoutChecklist();
const componentId = useComponentId("checkout-checklist");
const headingId = `${componentId}-heading`;

const firstItem = computed(() => items.value.at(0));

const moreCount = computed(() => items.value.length - 1);

const announcement = computed(() => {
  if (!firstItem.value) {
    return "";
  }

  const label = t(LABEL_KEYS[firstItem.value.name]);

  return t("shared.checkout.checklist.announcement", {
    items:
      moreCount.value === 0
        ? label
        : t("shared.checkout.checklist.label_and_more", { label, count: moreCount.value }, moreCount.value),
  });
});

function getLabelId(name: CheckoutChecklistItemNameType): string {
  return `${componentId}-${name}-label`;
}

function goToTarget(targetId: string): void {
  const target = document.getElementById(targetId);

  if (target) {
    showFocusZone(target, { focusElement: getFocusElement(target) });
  }
}

function getFocusElement(target: HTMLElement): HTMLElement | undefined {
  if (target.hasAttribute("tabindex")) {
    return target;
  }

  // The first control can be hidden: the "select all" checkbox is, on narrow screens
  return [...target.querySelectorAll<HTMLElement>(FOCUSABLE_CONTENT_SELECTOR)].find(isElementShown);
}
</script>

<style lang="scss">
@use "@/ui-kit/styles/hit-area" as *;

.checkout-checklist {
  $compact: "";

  --vc-icon-color: var(--color-danger-500);

  @apply text-xs text-neutral-700;

  &--compact {
    $compact: &;

    @apply flex items-center gap-2;
  }

  &:not(#{$compact}) {
    @apply rounded-[--vc-radius] border border-neutral-300 p-2.5;
  }

  @media print {
    @apply hidden;
  }

  &__heading {
    @apply mb-2.5 font-bold text-neutral-950;
  }

  &__list {
    @apply flex flex-col gap-y-2.5;
  }

  &__item {
    @apply flex gap-2;
  }

  &__content {
    @apply flex min-w-0 flex-col;
  }

  // Only the label is cut when the line is too long, the count after it stays; "pre" keeps the space between them
  &__summary {
    @apply flex min-w-0 grow whitespace-pre;
  }

  &__label {
    @apply break-words;

    #{$compact} & {
      @apply truncate;
    }
  }

  &__link {
    @apply relative self-start text-[--link-color] hover:text-[--link-hover-color];

    &::before {
      @include hit-area(1.5rem);
    }

    #{$compact} & {
      @apply shrink-0 self-auto;
    }
  }
}
</style>
