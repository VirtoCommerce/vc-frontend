<template>
  <div :class="['vc-line-items', { 'vc-line-items--mobile-view--compact': mobileView === 'compact' }]">
    <div class="vc-line-items__container">
      <!-- table header -->
      <div v-if="withHeader" class="vc-line-items__head">
        <VcCheckbox
          v-if="selectable"
          :aria-label="$t('ui_kit.accessibility.select_all_items')"
          :model-value="isAllItemsSelected"
          :indeterminate="isSomeItemsSelected"
          class="vc-line-items__checkbox"
          test-id="vc-line-items-head-checkbox"
          @change="($event) => selectAllItems($event as boolean)"
        />

        <div class="vc-line-items__product">
          {{ $t("ui_kit.labels.product") }}
        </div>

        <div
          v-if="showProperties"
          :class="[
            'vc-line-items__properties',
            {
              'vc-line-items__properties--wide': !showPrice,
            },
          ]"
        >
          {{ $t("ui_kit.labels.properties") }}
        </div>

        <div v-if="showPrice" class="vc-line-items__price">
          {{ $t("ui_kit.labels.price_per_item") }}
        </div>

        <div v-if="$slots.titles" class="vc-line-items__slot" :style="{ width: slotWidth }">
          <slot name="titles" />
        </div>

        <div v-if="showTotal" class="vc-line-items__total">
          {{ $t("ui_kit.labels.total") }}
        </div>

        <div v-if="removable" class="vc-line-items__removable"></div>
      </div>

      <!-- table body -->
      <div v-if="items.length || $slots['line-items']" class="vc-line-items__body">
        <slot name="line-items">
          <VcLineItem
            v-for="item in items"
            :key="item.id"
            :image-url="item.imageUrl"
            :name="item.name"
            :route="item.route"
            :properties="item.properties"
            :list-price="item.listPrice"
            :actual-price="item.actualPrice"
            :total="item.extendedPrice"
            :list-total="item.listTotal"
            :with-image="showImage"
            :with-properties="showProperties"
            :with-price="showPrice"
            :with-total="showTotal"
            :disabled="disabled"
            :deleted="item.deleted"
            :removable="removable"
            :selectable="selectable"
            :selected="selectable && selectedItemIds?.includes(item.id)"
            :browser-target="browserTarget"
            :show-placed-price="item.showPlacedPrice"
            :quantity="item.quantity"
            :data-product-sku="item.sku"
            @select="($event) => selectSingleItem(item.id, $event)"
            @remove="() => removeSingleItem(item.id)"
            @link-click="$emit('linkClick', item)"
          >
            <template #before>
              <slot name="before-content" v-bind="{ item }" />
            </template>

            <template v-if="$slots.default" #default>
              <div ref="slotElements">
                <slot v-bind="{ item }" />
              </div>
            </template>

            <template #after>
              <slot name="after-content" v-bind="{ item }" />
            </template>

            <template #after-image>
              <slot name="after-image" v-bind="{ item }" />
            </template>

            <template #after-title>
              <slot name="after-title" v-bind="{ item }" />
            </template>

            <template #eyebrow>
              <slot name="eyebrow" v-bind="{ item }" />
            </template>

            <template v-if="$slots.menu" #menu>
              <slot name="menu" v-bind="{ item }" />
            </template>

            <template v-if="$slots.status" #status>
              <slot name="status" v-bind="{ item }" />
            </template>
          </VcLineItem>
        </slot>
      </div>

      <slot name="after-items" />

      <!-- table footer -->
      <div v-if="selectable || withSubtotal" class="vc-line-items__foot">
        <template v-if="selectable">
          <VcButton
            class="vc-line-items__button vc-line-items__button--desktop"
            color="secondary"
            variant="outline"
            size="xs"
            :disabled="!selectedItemIds.length"
            @click="removeSelectedItems"
          >
            {{ $t("ui_kit.buttons.remove_selected") }}
          </VcButton>

          <VcButton
            class="vc-line-items__button vc-line-items__button--mobile"
            color="secondary"
            size="xs"
            variant="outline"
            @click="removeAllItems"
          >
            {{ $t("ui_kit.buttons.remove_all") }}
          </VcButton>
        </template>

        <div v-if="withSubtotal" class="vc-line-items__subtotal">
          <span class="vc-line-items__subtotal-label">{{ $t("ui_kit.labels.subtotal") }}:</span>

          <span class="vc-line-items__subtotal-sum">
            {{
              $n(
                calculatedSubtotal,
                subtotalCurrencyCode ? { key: "currency", currency: subtotalCurrencyCode } : "currency",
              )
            }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts" generic="T extends VcLineItemType">
import { useResizeObserver } from "@vueuse/core";
import { intersection, map, sumBy } from "lodash-es";
import { computed, provide, ref, toRef, watchEffect } from "vue";
import { vcLineItemContextKey } from "@/ui-kit/components/molecules/line-item/vc-line-item-context";
import { createWarnOnce } from "@/ui-kit/utilities";

export interface IEmits<T extends VcLineItemType> {
  (event: "remove:items", value: string[]): void;
  (event: "select:items", value: { itemIds: string[]; selected: boolean }): void;
  (event: "linkClick", value: T): void;
}

export interface IProps<T extends VcLineItemType> {
  /**
   * How the rows look when the screen is below `lg` and the list is at most 672px wide: `compact` draws them as compact
   * cards. Rows written in `#line-items` follow it too.
   */
  mobileView?: VcLineItemsMobileViewType;
  disabled?: boolean;
  /**
   * Compact cards show the quantity with the price (`2 × $10.00`) in place of the default slot. Every other layout
   * still shows the default slot: make your control readonly yourself. Selecting and removing still work.
   */
  readonly?: boolean;
  removable?: boolean;
  items?: T[];
  sharedSelectedItemIds?: string[];
  selectable?: boolean;
  withImage?: boolean;
  withProperties?: boolean;
  withPrice?: boolean;
  withTotal?: boolean;
  withSubtotal?: boolean;
  withHeader?: boolean;
  browserTarget?: BrowserTargetType;
  /** Currency code used to format the subtotal (e.g. for foreign-currency groups). Defaults to the app currency. */
  subtotalCurrencyCode?: string;
}

const emit = defineEmits<IEmits<T>>();

const props = withDefaults(defineProps<IProps<T>>(), {
  mobileView: "default",
  items: () => [],
  withHeader: true,
  browserTarget: "_blank",
});

defineSlots<{
  /** The title of the default slot's column, in the header. */
  titles?: () => unknown;
  /** `VcLineItem` rows of your own, in place of the ones made from `items`. Fill the slots of the rows themselves. */
  "line-items"?: () => unknown;
  /** Content above a row, e.g. a notice about the item. */
  "before-content"?: (props: { item: T }) => unknown;
  /**
   * A row's controls, e.g. an add-to-cart or a quantity input. The compact card keeps their line even in a row where
   * the content is off.
   */
  default?: (props: { item: T }) => unknown;
  /** Content under a row, e.g. validation messages. */
  "after-content"?: (props: { item: T }) => unknown;
  /**
   * Content under the image in a row up to `containers.2xl` wide. The compact card hides it when the `menu` slot is
   * passed, even if that slot renders nothing.
   */
  "after-image"?: (props: { item: T }) => unknown;
  /** Content under the name in a row wider than `containers.2xl`. */
  "after-title"?: (props: { item: T }) => unknown;
  /** The short line above the product name: the vendor or the brand, and short badges beside it. */
  eyebrow?: (props: { item: T }) => unknown;
  /**
   * `VcMenuItem` rows for the compact card's ⋮ menu, above "Remove". Other layouts don't show them, so repeat each
   * action in `after-title` for a wide list and in `after-image` for a narrow one. They don't follow the list's
   * `disabled`: disable them yourself. With `#line-items`, pass the slot to the rows.
   */
  menu?: (props: { item: T }) => unknown;
  /**
   * Chips about the item, such as its stock: under the control, or on the last line of the compact card. Other layouts
   * hide them in a deleted row. With `#line-items`, pass the slot to the rows.
   */
  status?: (props: { item: T }) => unknown;
  /** Content between the rows and the footer. */
  "after-items"?: () => unknown;
}>();

provide(vcLineItemContextKey, {
  mobileView: toRef(() => props.mobileView),
  readonly: toRef(() => props.readonly),
  warnOnce: createWarnOnce(),
});

const slotElements = ref<HTMLElement[]>([]);
const slotWidth = ref<string>("");

const showImage = computed(() => props.withImage && props.items.some((item) => item.imageUrl));
const showProperties = computed(() => props.withProperties && props.items.some((item) => item.properties?.length));
const showPrice = computed(() => props.withPrice && props.items.some((item) => item.listPrice || item.actualPrice));
const showTotal = computed(() => props.withTotal && hasTotal.value);

const hasTotal = computed(() => props.items.some((item) => item.extendedPrice));

const calculatedSubtotal = computed<number>(() =>
  hasTotal.value
    ? sumBy(
        props.items.filter((item) => selectedItemIds.value.includes(item.id) && item.extendedPrice),
        (item) => item.extendedPrice!.amount,
      )
    : 0,
);

const itemIds = computed(() => map(props.items, "id"));
const selectedItemIds = computed(() =>
  props.sharedSelectedItemIds ? intersection(props.sharedSelectedItemIds, itemIds.value) : itemIds.value,
);
const isAllItemsSelected = computed(() => selectedItemIds.value.length === props.items.length);
const isSomeItemsSelected = computed(
  () => selectedItemIds.value.length > 0 && selectedItemIds.value.length < props.items.length,
);

function selectSingleItem(itemId: string, value: boolean) {
  emit("select:items", { itemIds: [itemId], selected: value });
}

function selectAllItems(value: boolean) {
  emit("select:items", { itemIds: itemIds.value, selected: value });
}

function removeSingleItem(itemId: string) {
  emit("remove:items", [itemId]);
}

function removeSelectedItems() {
  emit("remove:items", selectedItemIds.value);
}

function removeAllItems() {
  emit("remove:items", itemIds.value);
}

function measureSlot(): void {
  const slot = slotElements.value[0];

  if (!slot) {
    slotWidth.value = "";
  } else if (slot.clientWidth > 0) {
    slotWidth.value = `${slot.clientWidth}px`;
  }
}

watchEffect(measureSlot);

// A compact readonly card hides the control, so its width comes only when the list grows into a table.
useResizeObserver(() => slotElements.value[0], measureSlot);
</script>

<style lang="scss" src="./vc-line-items.scss"></style>
