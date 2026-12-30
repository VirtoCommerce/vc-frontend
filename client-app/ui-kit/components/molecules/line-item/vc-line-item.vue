<template>
  <!--  eslint-disable -->
  <div
    :class="[
      'vc-line-item',
      {
        'vc-line-item--removable': removable,
        'vc-line-item--disabled': disabled,
        'vc-line-item--selected': selected,
        'vc-line-item--deleted': deleted,
      },
      isCompact && getCompactModifiers(),
    ]"
    @keydown="changeFocus"
  >
    <div v-if="$slots.before" class="vc-line-item__before">
      <slot name="before" />
    </div>

    <div class="vc-line-item__main">
      <VcCheckbox
        v-if="selectable"
        v-model="isSelected"
        :class="['vc-line-item__checkbox', { 'vc-line-item__checkbox--with-image': isCompact && hasImageContainer }]"
        :aria-label="$t('ui_kit.accessibility.select_item', { name })"
        test-id="vc-line-item-checkbox"
        @change="$emit('select', isSelected)"
      />

      <div v-if="hasImageContainer" class="vc-line-item__img-container">
        <!--  IMAGE -->
        <VcImage class="vc-line-item__img" :src="imageUrl" :alt="name" size-suffix="sm" lazy />

        <div class="vc-line-item__img-actions">
          <slot name="after-image" />
        </div>
      </div>

      <div
        :class="[
          'vc-line-item__content',
          {
            'vc-line-item__content--with-image': hasImageContainer,
            'vc-line-item__content--selectable': !hasImageContainer && selectable,
          },
        ]"
      >
        <div class="vc-line-item__name-container">
          <div v-if="hasSlotContent(slots.eyebrow?.())" class="vc-line-item__eyebrow" data-test-id="line-item-eyebrow">
            <slot name="eyebrow" />
          </div>

          <VcProductTitle
            class="vc-line-item__name"
            :disabled="disabled || deleted"
            :to="route"
            :title="name"
            :target="browserTarget"
            @click="$emit('linkClick')"
          >
            {{ name }}
          </VcProductTitle>

          <div class="vc-line-item__name-actions">
            <slot name="after-title" />
          </div>
        </div>

        <VcActionMenu
          v-if="isCompact"
          class="vc-line-item__menu"
          :aria-label="$t('ui_kit.accessibility.item_actions', { name })"
        >
          <slot name="menu" />

          <VcMenuItem
            v-if="removable"
            color="danger"
            data-test-id="remove-item-menu-item"
            :disabled="disabled"
            @click="$emit('remove')"
          >
            {{ $t("ui_kit.buttons.remove") }}
          </VcMenuItem>
        </VcActionMenu>

        <VcProductProperties v-if="hasCompactProperties" class="vc-line-item__compact-properties">
          <VcLineItemProperties
            :properties="withProperties ? properties : []"
            :vendor="vendor"
            :disabled="disabled || deleted"
          />
        </VcProductProperties>

        <div
          v-if="withProperties || withPrice"
          :class="[
            'vc-line-item__properties',
            {
              'vc-line-item__properties--wide': !withPrice,
              'vc-line-item__properties--hide': !withProperties && withPrice,
            },
          ]"
        >
          <VcLineItemProperties
            :properties="withProperties ? properties : []"
            :vendor="vendor"
            :disabled="disabled"
            :deleted="deleted"
          />

          <VcProperty
            v-if="withPrice && !deleted"
            class="vc-line-item__property-price"
            :label="$t('ui_kit.labels.price_per_item')"
            :disabled="disabled"
          >
            <VcProductPrice
              :list-price="showPlacedPrice ? actualPrice || listPrice : listPrice"
              :disabled="disabled"
              truncate
            />
          </VcProperty>
        </div>

        <div v-if="withPrice" class="vc-line-item__price">
          <VcProductPrice
            v-bind="unitPrice"
            :disabled="disabled"
            align="end"
          />
        </div>

        <div class="vc-line-item__mobile-row">
          <div
            v-if="hasUnitPrice || isQuantityShown"
            class="vc-line-item__unit-price"
            data-test-id="line-item-unit-price"
          >
            <template v-if="hasUnitPrice">
              <template v-if="isQuantityShown">
                <span class="vc-line-item__spoken-text">{{ quantityLabel }}</span>

                <span class="vc-line-item__quantity" aria-hidden="true">{{ formattedQuantity }} ×</span>
              </template>

              <span class="vc-line-item__spoken-text">{{ $t("ui_kit.labels.price_per_item") }}</span>

              <VcProductPrice
                v-bind="unitPrice"
                :disabled="disabled"
                single-line
              />
            </template>

            <span v-else class="vc-line-item__quantity">
              {{ quantityLabel }}
            </span>
          </div>

          <div class="vc-line-item__slot">
            <template v-if="hasSlotWrappers()">
              <div v-if="$slots.default" class="vc-line-item__control">
                <slot />
              </div>

              <div v-if="hasSlotContent(slots.status?.())" class="vc-line-item__status" data-test-id="line-item-status">
                <slot name="status" />
              </div>
            </template>

            <slot v-else />
          </div>

          <div v-if="withTotal && isCompact" class="vc-line-item__total-row">
            <span class="vc-line-item__total-label" data-test-id="line-item-total-label">
              {{ $t("ui_kit.labels.total") }}
            </span>

            <VcProductPrice
              class="vc-line-item__total"
              v-bind="totalPrice"
              align="end"
              :disabled="disabled"
              truncate
            />
          </div>

          <VcProductPrice
            v-else-if="withTotal"
            class="vc-line-item__total"
            v-bind="totalPrice"
            align="end"
            :disabled="disabled"
            truncate
          />
        </div>

        <VcButton
          v-if="removable"
          :aria-label="$t('ui_kit.buttons.remove_from_cart')"
          class="vc-line-item__remove-button"
          color="neutral"
          size="sm"
          variant="ghost"
          icon="delete-thin"
          data-test-id="remove-item-button"
          :disabled="disabled"
          @click="$emit('remove')"
        />
      </div>
    </div>

    <div v-if="$slots.after" class="vc-line-item__after">
      <slot name="after" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeMount, onBeforeUpdate, ref, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import { createWarnOnce, hasSlotContent } from "@/ui-kit/utilities";
import { vcLineItemContextKey } from "./vc-line-item-context";
import VcLineItemProperties from "./vc-line-item-properties.vue";
import type { RouteLocationRaw } from "vue-router";

interface IEmits {
  (event: "remove"): void;
  (event: "select", value: boolean): void;
  (event: "linkClick"): void;
}

interface IProps {
  imageUrl?: string;
  name: string;
  route?: RouteLocationRaw;
  properties?: VcPropertyType[];
  listPrice?: VcMoneyType;
  actualPrice?: VcMoneyType;
  total?: VcMoneyType;
  listTotal?: VcMoneyType;
  selectable?: boolean;
  selected?: boolean;
  removable?: boolean;
  disabled?: boolean;
  deleted?: boolean;
  withImage?: boolean;
  withProperties?: boolean;
  withPrice?: boolean;
  withTotal?: boolean;
  vendor?: VcVendorType;
  browserTarget?: BrowserTargetType;
  showPlacedPrice?: boolean;
  /**
   * The row's quantity. Only the compact card of a `readonly` VcLineItems shows it, in place of the default slot; an
   * editable list ignores it.
   */
  quantity?: number;
}

defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  properties: () => [],
  browserTarget: "_blank",
});

const slots = defineSlots<{
  /** Content above the row, e.g. a notice about the item. */
  before?: () => unknown;
  /** The item's controls, e.g. an add-to-cart or a quantity input. */
  default?: () => unknown;
  /** Content under the row, e.g. validation messages. */
  after?: () => unknown;
  /**
   * Content under the image in a row up to `containers.2xl` wide. The compact card hides it when the `menu` slot is
   * passed, even if that slot renders nothing.
   */
  "after-image"?: () => unknown;
  /** Content under the name in a row wider than `containers.2xl`. */
  "after-title"?: () => unknown;
  /**
   * The eyebrow, the short line above the product name: the maker line (the vendor or the brand) and short badges
   * beside it, as in `VcProductCard`. A slot that renders only comments or blank text, such as content under a
   * `v-if` that is off, does not fill it.
   */
  eyebrow?: () => unknown;
  /**
   * `VcMenuItem` rows for the compact card's ⋮ menu, above "Remove". Other layouts don't show them. Disable them
   * yourself in a disabled row.
   */
  menu?: () => unknown;
  /**
   * Chips about the item, such as its stock: under the control, or on the last line of the compact card. Other layouts
   * hide them in a deleted row.
   */
  status?: () => unknown;
}>();

const { n, t } = useI18n();

const list = inject(vcLineItemContextKey, undefined);
const warnOnce = list?.warnOnce ?? createWarnOnce();

const isCompact = computed(() => list?.mobileView.value === "compact");
const isReadonlyCard = computed(() => isCompact.value && !!list?.readonly.value && !props.deleted);
const isQuantityShown = computed(() => isReadonlyCard.value && hasQuantity());
const formattedQuantity = computed(() => n(props.quantity ?? 0));
const quantityLabel = computed(() => t("ui_kit.labels.quantity_value", { quantity: formattedQuantity.value }));
const hasUnitPrice = computed(
  () =>
    isCompact.value &&
    !!props.withPrice &&
    !props.deleted &&
    !!(props.listPrice || (props.showPlacedPrice && props.actualPrice)),
);
const unitPrice = computed(() => ({
  listPrice: props.listPrice,
  actualPrice: props.showPlacedPrice ? props.actualPrice : props.listPrice,
}));
const totalPrice = computed(() => ({
  listPrice: props.showPlacedPrice ? props.total : props.listTotal,
  actualPrice: props.total,
}));
const hasCompactProperties = computed(
  () =>
    isCompact.value &&
    ((props.withProperties && props.properties.length > 0) ||
      (!!props.vendor && (props.withProperties || props.withPrice))),
);

const hasImageContainer = computed(() => !!slots["after-image"] || props.withImage);

const isSelected = ref<boolean>(true);

function hasQuantity(): boolean {
  return typeof props.quantity === "number";
}

// By the slot, not its content: a status that shows up later must not re-create the control.
function hasSlotWrappers(): boolean {
  return isCompact.value || !!slots.status;
}

/** Calls the slots, so only during render: a computed would not follow their content. */
function getCompactModifiers() {
  // No control in the row: the total takes its place.
  const isTotalOnFirstLine = isQuantityShown.value || props.deleted;
  const hasControl = !isTotalOnFirstLine && hasSlotContent(slots.default?.());
  const hasFirstLine =
    hasUnitPrice.value || isQuantityShown.value || hasControl || (props.withTotal && isTotalOnFirstLine);
  const hasSecondLine = hasSlotContent(slots.status?.()) || (props.withTotal && !isTotalOnFirstLine);

  return {
    "vc-line-item--mobile-view--compact": true,
    "vc-line-item--with-quantity": isQuantityShown.value,
    "vc-line-item--total-first": isTotalOnFirstLine,
    "vc-line-item--mobile-row-empty": !hasFirstLine && !hasSecondLine,
    "vc-line-item--with-meta": hasFirstLine && hasSecondLine,
    // By the slot, not its content: a row whose menu is empty must not get the actions back under the image.
    "vc-line-item--with-menu": !!slots.menu,
  };
}

function changeFocus(event: KeyboardEvent) {
  const { target: targetElement, currentTarget } = event;
  if (!(currentTarget instanceof HTMLElement) || !(targetElement instanceof HTMLElement)) {
    return;
  }
  const targetClassList = targetElement.classList;
  let nextElement: Element | null = null;
  switch (event.key) {
    case "ArrowUp":
      nextElement = currentTarget.previousElementSibling;
      break;
    case "ArrowDown":
      nextElement = currentTarget.nextElementSibling;
      break;
  }
  if (nextElement && nextElement.classList.contains("vc-line-item") && nextElement instanceof HTMLElement) {
    const nextTargetElement = nextElement.querySelector(`.${[...targetClassList].join(".")}`);
    (nextTargetElement as HTMLElement | null)?.focus();
  }
}

function warnAboutMisuse(): void {
  if (slots.menu && !isCompact.value) {
    warnOnce(
      '[VcLineItem] `#menu` shows only in the compact card: set `mobile-view="compact"` on the VcLineItems around the row.',
    );
  }

  if (isReadonlyCard.value && slots.default && !hasQuantity()) {
    warnOnce(
      "[VcLineItem] A compact `readonly` list shows the row's `quantity`, and this row has none: it keeps its default slot. Pass `:quantity` to the row, or `quantity` in the list's `items`.",
    );
  }
}

watchEffect(() => {
  isSelected.value = props.selected;
});

if (import.meta.env.DEV) {
  onBeforeMount(warnAboutMisuse);
  onBeforeUpdate(warnAboutMisuse);
}
</script>

<style lang="scss" src="./vc-line-item.scss"></style>
