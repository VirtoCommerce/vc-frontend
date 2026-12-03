import { VcLineItems } from "..";
import { preparedLineItemMock1, preparedLineItemMock2 } from "../../../mocks/line-item.mock";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

// VcLineItems hands the caller's own item type back to its slots; the quantity stories read `item.quantity`.
type StoryLineItemType = VcLineItemType & { quantity?: number };

const meta: Meta<typeof VcLineItems<StoryLineItemType>> = {
  title: "Components/Molecules/VcLineItems",
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: VcLineItems as any,
  args: {
    readonly: false,
    disabled: false,
    removable: false,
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

/** Compact rows (narrow container): `#badges` go to the meta line under a dashed rule, `#menu` items to the ⋮ menu above "Remove". */
export const BadgesAndMenu: StoryType = {
  args: {
    items: [
      { ...preparedLineItemMock2, id: "1", quantity: 2 },
      { ...preparedLineItemMock2, id: "2", quantity: 1 },
    ],
    removable: true,
    withImage: true,
    withProperties: true,
    withPrice: true,
    withTotal: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<div class="max-w-sm"><VcLineItems v-bind="args">
      <template #default="{ item }">
        <VcAddToCart :model-value="item.quantity" hide-button />
      </template>

      <template #badges>
        <VcBadge color="success" variant="outline" rounded>In stock</VcBadge>
      </template>

      <template #menu="{ close }">
        <VcMenuItem color="secondary" @click="close">
          <template #prepend>
            <VcIcon name="bookmark" />
          </template>

          <span>Save for later</span>
        </VcMenuItem>
      </template>
    </VcLineItems></div>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
<VcLineItems :items="items" removable with-image with-properties with-price with-total>
  <template #default="{ item }">
    <VcAddToCart :model-value="item.quantity" hide-button />
  </template>

  <template #badges>
    <VcBadge color="success" variant="outline" rounded>In stock</VcBadge>
  </template>

  <template #menu="{ close }">
    <VcMenuItem color="secondary" @click="close">Save for later</VcMenuItem>
  </template>
</VcLineItems>
        `,
      },
    },
  },
};
