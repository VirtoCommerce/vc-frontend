import { ref } from "vue";
import { VcLineItems } from "..";
import { preparedLineItemMock1, preparedLineItemMock2 } from "../../../mocks/line-item.mock";
import { getMoney } from "../../../mocks/money.mock";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const COMPACT_DESCRIPTION =
  "Compact cards show on a screen below `lg` (1024px), in a list at most 672px wide. Narrow the window to see them.";

function createCompactItems(): VcLineItemType[] {
  return [
    { ...preparedLineItemMock2, id: "1", quantity: 2, extendedPrice: getMoney(94.5), showPlacedPrice: true },
    {
      ...preparedLineItemMock2,
      id: "2",
      name: "Eye Bolt with Shoulder, Carbon Steel 4.6, Hot Dipped Galvanized, M6x70, Pack of 25",
      quantity: 1200,
      listPrice: getMoney(12345.67),
      actualPrice: getMoney(12345.67),
      extendedPrice: getMoney(14814804),
      properties: [
        ...preparedLineItemMock2.properties!,
        { name: "SYSTEM OF MEASUREMENT", label: "SYSTEM OF MEASUREMENT", value: "Inch" },
      ],
    },
  ];
}

const meta: Meta<typeof VcLineItems<VcLineItemType>> = {
  title: "Components/Molecules/VcLineItems",
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: VcLineItems as any,
  args: {
    readonly: false,
    disabled: false,
    removable: false,
  },
  argTypes: {
    mobileView: {
      control: "radio",
      options: ["default", "compact"],
      type: { name: "string", required: false },
      table: {
        type: { summary: "VcLineItemsMobileViewType" },
        defaultValue: { summary: "default" },
      },
    },
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: '<VcLineItems v-bind="args" />',
  }),
};

export default meta;
type StoryType = StoryObj<typeof meta>;

export const Basic: StoryType = {
  args: {
    items: [preparedLineItemMock2, preparedLineItemMock2, preparedLineItemMock2],
  },
};

export const NoRoute: StoryType = {
  args: {
    items: [preparedLineItemMock1, preparedLineItemMock1, preparedLineItemMock1],
  },
};

export const Selectable: StoryType = {
  args: {
    items: [preparedLineItemMock2, preparedLineItemMock2, preparedLineItemMock2],
    selectable: true,
  },
};

export const Removable: StoryType = {
  args: {
    items: [preparedLineItemMock2, preparedLineItemMock2, preparedLineItemMock2],
    removable: true,
  },
};

export const WithImage: StoryType = {
  args: {
    items: [preparedLineItemMock2, preparedLineItemMock2, preparedLineItemMock2],
    withImage: true,
    removable: true,
  },
};

export const WithImageAndProperties: StoryType = {
  args: {
    items: [preparedLineItemMock2, preparedLineItemMock2, preparedLineItemMock2],
    withImage: true,
    withProperties: true,
    removable: true,
  },
};

export const QuantityInput: StoryType = {
  args: {
    items: [
      {
        ...preparedLineItemMock2,
        id: "1",
        quantity: 4,
      },
      {
        ...preparedLineItemMock2,
        id: "2",
        quantity: 1999,
      },
      {
        ...preparedLineItemMock2,
        id: "3",
      },
    ],
    removable: true,
    withImage: true,
    withProperties: true,
    withPrice: true,
    withTotal: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcLineItems v-bind="args">
      <template #titles>
        <div class="text-end">Quantity</div>
      </template>

      <template #default="{ item }">
        <VcAddToCart
          @update:modelValue="$emit('change:itemQuantity', { item, quantity: $event })"
        />
      </template>
    </VcLineItems>`,
  }),
};

export const AddToCart: StoryType = {
  args: {
    items: [
      {
        ...preparedLineItemMock2,
        id: "1",
        quantity: 4,
      },
      {
        ...preparedLineItemMock2,
        id: "2",
        quantity: 1999,
      },
      {
        ...preparedLineItemMock2,
        id: "3",
        quantity: 1,
      },
    ],
    removable: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcLineItems v-bind="args">
      <template #default="{ item }">
          <VcAddToCart
            :model-value="item.quantity"
            is-active
            is-available
            is-buyable
            is-in-stock
            :available-quantity="999999"
          />

          <div class="flex gap-1 mt-1.5">
            <VcChip size="sm" variant="tonal" color="neutral" rounded>
              <VcIcon name="cart" variant="solid" />
              10
            </VcChip>
          </div>
      </template>
    </VcLineItems>`,
  }),
};

export const Eyebrow: StoryType = {
  args: {
    items: [
      { ...preparedLineItemMock2, id: "1" },
      { ...preparedLineItemMock2, id: "2" },
    ],
    withImage: true,
    withProperties: true,
    withPrice: true,
    removable: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcLineItems v-bind="args">
      <template #eyebrow="{ item }">
        Product Brand
        <VcBadge v-if="item.id === '2'" variant="soft" color="success" size="sm" rounded>Variants</VcBadge>
      </template>
    </VcLineItems>`,
  }),
};

// A new set for each story: the steppers write into the items.
function getCompactArgs() {
  return {
    items: createCompactItems(),
    mobileView: "compact" as const,
    withImage: true,
    withProperties: true,
    withPrice: true,
    withTotal: true,
    removable: true,
  };
}

function getCompactParameters({ description = "", code }: { description?: string; code?: string } = {}) {
  return {
    docs: {
      description: { story: `${COMPACT_DESCRIPTION} ${description}`.trim() },
      ...(code && { source: { code } }),
    },
  };
}

const QUANTITY_SLOT = `<template #default="{ item }">
        <VcQuantityStepper v-model="item.quantity" :name="item.name" :disabled="args.disabled || args.readonly" />
      </template>`;

const STATUS_SLOT = `<template #status="{ item }">
        <VcChip size="sm" variant="soft" color="success" rounded>In stock 120</VcChip>
        <VcChip size="sm" variant="soft" color="info" rounded>In cart {{ item.quantity }}</VcChip>
      </template>`;

export const Compact: StoryType = {
  args: getCompactArgs(),
  parameters: getCompactParameters({
    description:
      "Other layouts don't show the `menu` slot, so repeat its actions in `after-title` for a wide list and in `after-image` for a narrow one: the compact card hides `after-image` when there is a `menu`.",
    code: `<VcLineItems
  :items="items"
  mobile-view="compact"
  with-image
  with-properties
  with-price
  with-total
  removable
  @remove:items="remove"
>
  <template #default="{ item }">
    <VcQuantityStepper v-model="item.quantity" :name="item.name" />
  </template>

  <template #after-image="{ item }">
    <VcButton icon="bookmark" size="xs" variant="ghost" aria-label="Save for later" @click="saveForLater(item)" />
  </template>

  <template #after-title="{ item }">
    <VcButton size="xs" variant="outline" @click="saveForLater(item)">Save for later</VcButton>
  </template>

  <template #menu="{ item }">
    <VcMenuItem @click="saveForLater(item)">Save for later</VcMenuItem>
  </template>
</VcLineItems>`,
  }),
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcLineItems v-bind="args">
      ${QUANTITY_SLOT}

      <template #after-image>
        <div class="mt-1 text-center">
          <VcButton
            icon="bookmark"
            size="xs"
            variant="ghost"
            aria-label="Save for later"
            :disabled="args.disabled"
          />
        </div>
      </template>

      <template #after-title>
        <VcButton class="mt-1" size="xs" variant="outline" :disabled="args.disabled">Save for later</VcButton>
      </template>

      <template #menu>
        <VcMenuItem :disabled="args.disabled">Save for later</VcMenuItem>
      </template>
    </VcLineItems>`,
  }),
};

export const CompactReadonly: StoryType = {
  args: { ...getCompactArgs(), readonly: true, removable: false },
  parameters: getCompactParameters(),
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcLineItems v-bind="args">
      ${QUANTITY_SLOT}
    </VcLineItems>`,
  }),
};

export const CompactReadonlyWithoutPrice: StoryType = {
  ...CompactReadonly,
  args: { ...getCompactArgs(), readonly: true, removable: false, withPrice: false, withTotal: false },
};

export const CompactSelectableWithStatus: StoryType = {
  args: { ...getCompactArgs(), selectable: true, sharedSelectedItemIds: ["1"] },
  parameters: getCompactParameters({
    code: `<VcLineItems
  :items="items"
  mobile-view="compact"
  selectable
  :shared-selected-item-ids="selectedIds"
  with-image
  with-properties
  with-price
  with-total
  removable
  @select:items="select"
  @remove:items="remove"
>
  <template #default="{ item }">
    <VcQuantityStepper v-model="item.quantity" :name="item.name" />
  </template>

  <template #status="{ item }">
    <VcChip size="sm" variant="soft" color="success" rounded>In stock 120</VcChip>
    <VcChip size="sm" variant="soft" color="info" rounded>In cart {{ item.quantity }}</VcChip>
  </template>
</VcLineItems>`,
  }),
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcLineItems v-bind="args">
      ${QUANTITY_SLOT}

      ${STATUS_SLOT}
    </VcLineItems>`,
  }),
};

export const CompactDeleted: StoryType = {
  args: {
    ...getCompactArgs(),
    items: createCompactItems().map((item) => ({ ...item, deleted: true, route: undefined })),
  },
  parameters: getCompactParameters(),
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcLineItems v-bind="args">
      ${QUANTITY_SLOT}

      <template #after-content>
        <VcAlert color="danger" size="sm" variant="soft" icon>The product is no longer available</VcAlert>
      </template>
    </VcLineItems>`,
  }),
};

export const CompactDisabled: StoryType = {
  ...Compact,
  args: { ...getCompactArgs(), disabled: true },
  parameters: getCompactParameters({
    description: "The slots don't follow the list's `disabled`: disable what you put in them yourself.",
    code: `<VcLineItems
  :items="items"
  mobile-view="compact"
  disabled
  with-image
  with-properties
  with-price
  with-total
  removable
  @remove:items="remove"
>
  <template #default="{ item }">
    <VcQuantityStepper v-model="item.quantity" :name="item.name" disabled />
  </template>

  <template #after-image>
    <VcButton icon="bookmark" size="xs" variant="ghost" aria-label="Save for later" disabled />
  </template>

  <template #after-title>
    <VcButton size="xs" variant="outline" disabled>Save for later</VcButton>
  </template>

  <template #menu>
    <VcMenuItem disabled>Save for later</VcMenuItem>
  </template>
</VcLineItems>`,
  }),
};

export const CompactOwnRowsWithoutImage: StoryType = {
  args: { ...getCompactArgs(), withImage: false, selectable: true },
  parameters: getCompactParameters({
    description: "Rows written by hand in `#line-items` follow the list's `mobileView`. These have no image.",
    code: `<VcLineItems
  :items="items"
  mobile-view="compact"
  selectable
  :shared-selected-item-ids="selectedIds"
  @select:items="select"
  @remove:items="remove"
>
  <template #line-items>
    <VcLineItem
      v-for="item in items"
      :key="item.id"
      :name="item.name"
      :route="item.route"
      :properties="item.properties"
      :list-price="item.listPrice"
      :actual-price="item.actualPrice"
      :total="item.extendedPrice"
      :show-placed-price="item.showPlacedPrice"
      :quantity="item.quantity"
      :selected="selectedIds.includes(item.id)"
      selectable
      removable
      with-properties
      with-price
      with-total
      @select="select({ itemIds: [item.id], selected: $event })"
      @remove="remove([item.id])"
    >
      <VcQuantityStepper v-model="item.quantity" :name="item.name" />
    </VcLineItem>
  </template>
</VcLineItems>`,
  }),
  render: (args) => ({
    setup: () => {
      const selectedIds = ref(["1"]);

      function select({ itemIds, selected }: { itemIds: string[]; selected: boolean }) {
        const otherIds = selectedIds.value.filter((id) => !itemIds.includes(id));
        selectedIds.value = selected ? [...otherIds, ...itemIds] : otherIds;
      }

      return { args, selectedIds, select };
    },
    template: `<VcLineItems v-bind="args" :shared-selected-item-ids="selectedIds" @select:items="select">
      <template #line-items>
        <VcLineItem
          v-for="item in args.items"
          :key="item.id"
          :name="item.name"
          :route="item.route"
          :properties="item.properties"
          :list-price="item.listPrice"
          :actual-price="item.actualPrice"
          :total="item.extendedPrice"
          :show-placed-price="item.showPlacedPrice"
          :quantity="item.quantity"
          :selected="selectedIds.includes(item.id)"
          selectable
          removable
          with-properties
          with-price
          with-total
          @select="select({ itemIds: [item.id], selected: $event })"
        >
          <VcQuantityStepper v-model="item.quantity" :name="item.name" />
        </VcLineItem>
      </template>
    </VcLineItems>`,
  }),
};
