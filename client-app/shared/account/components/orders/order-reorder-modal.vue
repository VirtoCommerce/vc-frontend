<template>
  <VcModal
    class="order-reorder-modal"
    :title="$t('pages.account.orders.reorder.title', { number: order.number })"
    max-width="60rem"
    is-mobile-fullscreen
    dividers
    scrollable
    test-id="order-reorder-modal"
  >
    <div class="order-reorder-modal__body">
      <VcAlert class="order-reorder-modal__note" color="info" size="sm" variant="soft" icon>
        {{ $t("pages.account.orders.reorder.note", { date: $d(order.createdDate, "short") }) }}
      </VcAlert>

      <VcAlert v-if="error" color="danger" size="sm" variant="soft" icon role="alert">
        {{ $t("pages.account.orders.reorder.load_error") }}
      </VcAlert>

      <template v-else>
        <VcAlert v-if="pricesSumError" color="warning" size="sm" variant="soft" icon role="alert">
          {{ $t("pages.account.orders.reorder.prices_error") }}
        </VcAlert>

        <VcCheckbox
          v-if="availableLines.length"
          class="order-reorder-modal__select-all"
          :model-value="isAllSelected"
          :indeterminate="isSomeSelected"
          :disabled="changing"
          test-id="order-reorder-select-all-checkbox"
          @change="selectAll($event)"
        >
          {{ $t("pages.account.orders.reorder.select_all") }}
        </VcCheckbox>

        <VcLineItems
          v-if="availableLines.length"
          class="order-reorder-modal__lines"
          :items="availableItems"
          :shared-selected-item-ids="selectedIds"
          :disabled="changing"
          with-image
          with-properties
          with-price
          with-total
          :with-subtotal="arePricesCurrent"
          :subtotal-currency-code="currencyCode"
        >
          <template #titles>
            <div class="order-reorder-modal__quantity-title">
              {{ $t("common.labels.quantity") }}
            </div>
          </template>

          <template #line-items>
            <VcLineItem
              v-for="item in availableItems"
              :key="item.id"
              :image-url="item.imageUrl"
              :name="item.name"
              :route="item.route"
              :properties="item.properties"
              :list-price="item.listPrice"
              :actual-price="item.actualPrice"
              :total="item.extendedPrice"
              :list-total="item.listTotal"
              :show-placed-price="item.showPlacedPrice"
              :disabled="changing"
              :selected="selectedIds.includes(item.id)"
              :data-product-sku="item.sku"
              selectable
              with-image
              with-properties
              with-price
              with-total
              @select="select(item.id, $event)"
            >
              <div class="order-reorder-modal__quantity">
                <QuantityControl
                  mode="stepper"
                  :model-value="quantities[item.id]"
                  :name="item.id"
                  :min-quantity="item.line.minQuantity"
                  :max-quantity="item.line.maxQuantity"
                  :pack-size="item.line.packSize"
                  :available-quantity="item.line.product?.availabilityData.availableQuantity"
                  :is-in-stock="item.line.product?.availabilityData.isInStock"
                  :is-available="item.line.product?.availabilityData.isAvailable"
                  :is-buyable="item.line.product?.availabilityData.isBuyable"
                  :disabled="changing"
                  :emit-update-on-stepper-change="false"
                  validate-on-mount
                  :aria-label="$t('pages.account.orders.reorder.quantity_label', { name: item.name })"
                  @update:model-value="quantities[item.id] = $event"
                  @update:validation="setValidation(item.id, $event.isValid)"
                />

                <InStock
                  class="order-reorder-modal__stock"
                  show-low-stock
                  :is-in-stock="item.line.product?.availabilityData.isInStock"
                  :quantity="item.line.product?.availabilityData.availableQuantity"
                  :is-digital="item.line.product?.productType === ProductType.Digital"
                />
              </div>

              <template v-if="item.priceBadge && item.line.paidPrice" #after>
                <div class="order-reorder-modal__price-change">
                  <VcBadge :color="item.priceBadge.color" variant="soft" size="sm" rounded>
                    <VcIcon :name="item.priceBadge.icon" />

                    {{ item.priceBadge.label }}
                  </VcBadge>

                  <span class="order-reorder-modal__was">
                    {{ $t("pages.account.orders.reorder.was_price", { price: item.line.paidPrice.formattedAmount }) }}
                  </span>
                </div>
              </template>
            </VcLineItem>
          </template>
        </VcLineItems>

        <section
          v-if="unavailableLines.length"
          class="order-reorder-modal__unavailable"
          :aria-labelledby="unavailableTitleId"
        >
          <VcTypography :id="unavailableTitleId" tag="h3" variant="h5">
            {{
              $t(
                "pages.account.orders.reorder.unavailable_title",
                { n: $n(unavailableLines.length) },
                unavailableLines.length,
              )
            }}
          </VcTypography>

          <VcLineItems :items="unavailableItems" :with-header="false" with-image with-properties>
            <template #line-items>
              <VcLineItem
                v-for="item in unavailableItems"
                :key="item.id"
                :image-url="item.imageUrl"
                :name="item.name"
                :route="item.route"
                :properties="item.properties"
                with-image
                with-properties
                :deleted="!item.isConfigurable"
              >
                <template #after>
                  <span class="order-reorder-modal__reason">
                    {{
                      item.isConfigurable
                        ? $t("pages.account.orders.reorder.configurable")
                        : $t("common.messages.product_no_longer_available")
                    }}
                  </span>
                </template>
              </VcLineItem>
            </template>
          </VcLineItems>
        </section>
      </template>

      <VcLoaderOverlay :visible="loading || isPricesPending" />
    </div>

    <template #actions="{ close }">
      <div class="order-reorder-modal__actions">
        <span class="order-reorder-modal__summary" aria-live="polite">{{ selectedSummary }}</span>

        <VcButton
          class="order-reorder-modal__cancel"
          color="secondary"
          variant="outline"
          :disabled="changing"
          @click="close()"
        >
          {{ $t("common.buttons.cancel") }}
        </VcButton>

        <VcButton
          class="order-reorder-modal__add"
          :disabled="!!error || !selectedLines.length || hasInvalidSelected"
          :loading="changing"
          data-test-id="order-reorder-add-button"
          @click="addToCart(close)"
        >
          <span class="order-reorder-modal__add-text">
            {{ $t("pages.account.orders.reorder.add_items", { n: $n(selectedLines.length) }, selectedLines.length) }}
          </span>

          <span class="order-reorder-modal__add-text-short">{{ $t("common.buttons.add_to_cart") }}</span>
        </VcButton>
      </div>
    </template>
  </VcModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useGetProductsPricesSumQuery } from "@/core/api/graphql/cart";
import { useGetProductsAvailabilityQuery } from "@/core/api/graphql/catalog";
import { ProductType, ValidationErrorObjectType } from "@/core/enums";
import { globals } from "@/core/globals";
import {
  getProductRoute,
  getReorderLines,
  getReorderPriceChange,
  isReorderLineLimited,
  Logger,
} from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { useShortCart } from "@/shared/cart";
import { InStock } from "@/shared/catalog";
import { useNotifications } from "@/shared/notification";
import { useComponentId } from "@/ui-kit/composables";
import type { CustomerOrderType, GetProductsPricesSumQuery } from "@/core/api/graphql/types";
import type { ReorderLineType, ReorderPriceChangeType } from "@/core/utilities";
import type { RouteLocationRaw } from "vue-router";
import QuantityControl from "@/shared/common/components/quantity-control.vue";

interface IProps {
  order: CustomerOrderType;
}

type ProductPricesType = NonNullable<GetProductsPricesSumQuery["productsPricesSum"]>["items"][number];

interface IPriceBadge {
  color: "warning" | "success";
  icon: string;
  label: string;
}

interface IReorderItem {
  id: string;
  name: string;
  sku: string;
  imageUrl?: string;
  route?: RouteLocationRaw;
  properties: { name: string; label: string; value: string }[];
  listPrice?: VcMoneyType;
  actualPrice?: VcMoneyType;
  extendedPrice?: VcMoneyType;
  listTotal?: VcMoneyType;
  showPlacedPrice: boolean;
  priceBadge?: IPriceBadge;
  isConfigurable: boolean;
  line: ReorderLineType;
}

const props = defineProps<IProps>();

const NOTIFICATIONS_GROUP = "order-reorder";

const { t, n } = useI18n();
const { addItemsToCart, changing } = useShortCart();
const notifications = useNotifications();

const unavailableTitleId = useComponentId("order-reorder-unavailable-title");

const currencyCode = globals.currencyCode;

// Gifts are not what the customer ordered: order details lists them apart and reorder leaves them out.
const orderLines = computed(() => (props.order.items ?? []).filter((item) => !item.isGift));
const productIds = computed(() => [...new Set(orderLines.value.map((item) => item.productId))]);

const { result, loading, error } = useGetProductsAvailabilityQuery(productIds);

const lines = computed(() =>
  result.value ? getReorderLines(orderLines.value, result.value.products?.items ?? []) : [],
);
const availableLines = computed(() => lines.value.filter((line) => !line.unavailableReason));
const unavailableLines = computed(() => lines.value.filter((line) => line.unavailableReason));

const quantities = ref<Record<string, number>>({});
const selectedIds = ref<string[]>([]);
const invalidIds = ref<string[]>([]);

const pricesSumItems = computed(() =>
  availableLines.value.map((line) => ({ productId: line.productId, quantity: getQuantity(line) })),
);

const { result: pricesSumResult, error: pricesSumError } = useGetProductsPricesSumQuery(pricesSumItems);

const isPricesPending = computed(
  () => !!pricesSumItems.value.length && !pricesSumResult.value && !pricesSumError.value,
);

// A failed refetch keeps the previous response, whose prices no longer match the quantities.
const pricesByProductId = computed(
  () =>
    new Map(
      pricesSumError.value
        ? []
        : (pricesSumResult.value?.productsPricesSum?.items ?? []).map((item) => [item.productId, item]),
    ),
);
// Until a quantity change is priced, the kept response holds the totals of the previous quantity. A product the
// response leaves out has no price rather than an old one, so it does not hold the subtotal back.
const arePricesCurrent = computed(
  () =>
    !!pricesSumResult.value &&
    !pricesSumError.value &&
    availableLines.value.every((line) => {
      const prices = pricesByProductId.value.get(line.productId);

      return !prices || prices.quantity === getQuantity(line);
    }),
);

const availableItems = computed(() => availableLines.value.map(toItem));
const unavailableItems = computed(() => unavailableLines.value.map(toItem));

const selectedLines = computed(() => availableLines.value.filter((line) => selectedIds.value.includes(line.id)));
const selectedUnits = computed(() => selectedLines.value.reduce((sum, line) => sum + getQuantity(line), 0));
const isAllSelected = computed(
  () => !!availableLines.value.length && selectedLines.value.length === availableLines.value.length,
);
const isSomeSelected = computed(() => !!selectedLines.value.length && !isAllSelected.value);
const hasInvalidSelected = computed(() => selectedLines.value.some((line) => invalidIds.value.includes(line.id)));

const selectedSummary = computed(() =>
  t("pages.account.orders.quick_list.items_and_units", {
    items: t("pages.account.orders.quick_list.items", { n: n(selectedLines.value.length) }, selectedLines.value.length),
    units: t("pages.account.orders.quick_list.units", { n: n(selectedUnits.value) }, selectedUnits.value),
  }),
);

watch(
  availableLines,
  (newLines, oldLines) => {
    if (oldLines?.length) {
      return;
    }

    quantities.value = Object.fromEntries(newLines.map((line) => [line.id, line.quantity]));
    selectedIds.value = newLines.map((line) => line.id);
  },
  { immediate: true },
);

function getQuantity(line: ReorderLineType): number {
  return quantities.value[line.id] ?? line.quantity;
}

function getCurrentPrices(line: ReorderLineType): ProductPricesType | undefined {
  const prices = pricesByProductId.value.get(line.productId);

  return prices?.quantity === getQuantity(line) ? prices : undefined;
}

function toItem(line: ReorderLineType): IReorderItem {
  const prices = getCurrentPrices(line);
  const currentPrice = prices?.showPlacedPrice ? prices.placedPrice : prices?.listPrice;

  return {
    id: line.id,
    name: line.name,
    sku: line.sku,
    imageUrl: line.imageUrl,
    route: line.product ? getProductRoute(line.productId, line.product.slug) : undefined,
    properties: [
      { name: "sku", label: t("common.labels.sku"), value: line.sku },
      { name: "ordered", label: t("pages.account.orders.reorder.ordered_label"), value: n(line.orderedQuantity) },
    ],
    listPrice: prices?.listPrice,
    actualPrice: prices?.placedPrice,
    extendedPrice: prices?.extendedPrice,
    listTotal: prices?.listTotal,
    showPlacedPrice: !!prices?.showPlacedPrice,
    priceBadge: getPriceBadge(getReorderPriceChange(line.paidPrice, currentPrice)),
    isConfigurable: line.unavailableReason === "configurable",
    line,
  };
}

function getPriceBadge(change?: ReorderPriceChangeType): IPriceBadge | undefined {
  if (!change) {
    return undefined;
  }

  return change === "up"
    ? { color: "warning", icon: "arrow-up", label: t("pages.account.orders.reorder.price_up") }
    : { color: "success", icon: "arrow-down", label: t("pages.account.orders.reorder.price_down") };
}

function select(id: string, value: boolean): void {
  selectedIds.value = value ? [...selectedIds.value, id] : selectedIds.value.filter((itemId) => itemId !== id);
}

function setValidation(id: string, isValid: boolean): void {
  invalidIds.value = isValid
    ? invalidIds.value.filter((itemId) => itemId !== id)
    : [...new Set([...invalidIds.value, id])];
}

function selectAll(value: boolean): void {
  selectedIds.value = value ? availableLines.value.map((line) => line.id) : [];
}

async function addToCart(close: () => void): Promise<void> {
  const linesToAdd = selectedLines.value.map((line) => ({ ...line, quantity: getQuantity(line) }));

  try {
    const cart = await addItemsToCart(
      linesToAdd.map((line) => ({ productId: line.productId, quantity: line.quantity })),
    );

    if (!cart) {
      return;
    }

    const skipped = linesToAdd.filter((line) =>
      cart.validationErrors.some(
        (validationError) =>
          validationError.objectType === ValidationErrorObjectType.CatalogProduct &&
          validationError.objectId === line.productId,
      ),
    );
    const added = linesToAdd.filter((line) => !skipped.includes(line));
    const limited = added.filter(isReorderLineLimited);

    close();
    notifyResult(added, limited, skipped);
  } catch (e) {
    Logger.error(`${addToCart.name}`, e);
  }
}

function notifyResult(added: ReorderLineType[], limited: ReorderLineType[], skipped: ReorderLineType[]): void {
  const separator = t("pages.account.orders.quick_list.list_separator");

  if (added.length) {
    notifications.success({
      text: t("pages.account.orders.reorder.added", { number: props.order.number, n: n(added.length) }, added.length),
      group: NOTIFICATIONS_GROUP,
      singleInGroup: true,
      button: { text: t("common.buttons.view_cart"), to: { name: ROUTES.CART.NAME } },
    });
  }

  if (limited.length) {
    notifications.warning({
      text: t("pages.account.orders.reorder.limited", {
        names: limited.map((line) => line.name).join(separator),
      }),
      group: `${NOTIFICATIONS_GROUP}-limited`,
      singleInGroup: true,
    });
  }

  if (skipped.length) {
    notifications.warning({
      text: t("pages.account.orders.reorder.skipped", {
        names: skipped.map((line) => line.name).join(separator),
      }),
      group: `${NOTIFICATIONS_GROUP}-skipped`,
      singleInGroup: true,
    });
  }
}
</script>

<style lang="scss">
.order-reorder-modal {
  &__body {
    @apply relative flex min-h-40 flex-col gap-4;
  }

  &__select-all {
    @apply self-start;
  }

  // The list sizes its titles only from its own rows, so the quantity title copies a line's slot width.
  &__quantity-title {
    @apply w-32 text-center;
  }

  // Stretched: the stepper is a size container and has no width of its own.
  &__quantity {
    @apply flex flex-col gap-2;
  }

  &__stock {
    @apply self-center;
  }

  &__price-change {
    @apply flex flex-wrap items-center justify-end gap-2 text-sm;
  }

  &__was {
    @apply text-neutral-600;
  }

  &__unavailable {
    @apply flex flex-col gap-3;
  }

  &__reason {
    @apply text-sm text-neutral-700;
  }

  &__actions {
    @apply flex w-full flex-wrap items-center justify-end gap-3;
  }

  &__summary {
    @apply me-auto text-sm text-neutral-700;
  }

  &__cancel,
  &__add {
    @apply grow;

    @media (width >= theme("screens.sm")) {
      @apply grow-0;
    }
  }

  &__add-text {
    @apply hidden;

    @media (width >= theme("screens.sm")) {
      @apply inline;
    }
  }

  &__add-text-short {
    @media (width >= theme("screens.sm")) {
      @apply hidden;
    }
  }
}
</style>
