import { VcLineItems } from "..";
import { preparedLineItemMock1, preparedLineItemMock2 } from "../../../mocks/line-item.mock";
import { getMoney } from "../../../mocks/money.mock";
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

/** Price per item and Total take the width of the widest value in the list, not the kit width sized for big prices. */
export const FittedPriceColumns: StoryType = {
  args: {
    items: [
      {
        ...preparedLineItemMock2,
        id: "1",
        quantity: 2,
        listPrice: getMoney(100),
        actualPrice: getMoney(100),
        extendedPrice: getMoney(200),
      },
      {
        ...preparedLineItemMock2,
        id: "2",
        quantity: 3,
        listPrice: getMoney(1399),
        actualPrice: getMoney(1240),
        extendedPrice: getMoney(3720),
        showPlacedPrice: true,
      },
      {
        ...preparedLineItemMock2,
        id: "3",
        quantity: 12,
        listPrice: getMoney(15500),
        actualPrice: getMoney(15500),
        extendedPrice: getMoney(186000),
      },
    ],
    withImage: true,
    withProperties: true,
    withPrice: true,
    withTotal: true,
    withSubtotal: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcLineItems v-bind="args">
      <template #titles>
        <div class="text-center">Quantity</div>
      </template>

      <template #default="{ item }">
        <VcAddToCart hide-button :model-value="item.quantity" disabled />
      </template>
    </VcLineItems>`,
  }),
};
