import { VcLineItem, VcAlert } from "..";
import { preparedLineItemMock2 as lineItem } from "../../../mocks/line-item.mock";
import { VcAddToCart } from "../../organisms";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const meta: Meta<typeof VcLineItem> = {
  title: "Components/Molecules/VcLineItem",
  component: VcLineItem,
  argTypes: {
    onRemove: { action: "removeButtonClick" },
  },
  args: {
    removable: false,
    disabled: false,
    deleted: false,
  },
  decorators: [() => ({ template: '<div class="@container"><story /></div>' })],
  parameters: {
    docs: {
      description: {
        component:
          "Lays itself out by its container's width: render it inside `VcLineItems` (an `@container`) or another `@container` element.",
      },
    },
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: '<VcLineItem v-bind="args" />',
  }),
};

export default meta;
type StoryType = StoryObj<typeof meta>;

const basicArgs = {
  imageUrl: lineItem.imageUrl,
  name: lineItem.name,
  route: lineItem.route,
  properties: lineItem.properties,
  listPrice: lineItem.listPrice,
  actualPrice: lineItem.actualPrice,
  total: lineItem.extendedPrice,
};

export const Basic: StoryType = {
  args: basicArgs,
};

export const Selectable: StoryType = {
  args: {
    ...basicArgs,
    selectable: true,
    removable: true,
  },
};

export const Removable: StoryType = {
  args: {
    ...basicArgs,
    removable: true,
  },
};

export const Disabled: StoryType = {
  args: {
    ...basicArgs,
    selectable: true,
    removable: true,
    disabled: true,
  },
};

export const DeletedProduct: StoryType = {
  args: {
    ...basicArgs,
    removable: true,
    deleted: true,
  },
  render: (args) => ({
    components: { VcLineItem, VcAlert },
    setup: () => ({ args }),
    template: `<VcLineItem v-bind="args">
      <template #after>
        <VcAlert color="danger" size="sm" variant="outline-dark" icon>
          Validation error
        </VcAlert>
      </template>
    </VcLineItem>`,
  }),
};

export const AddToCart: StoryType = {
  args: {
    ...basicArgs,
    removable: true,
  },
  render: (args) => ({
    components: { VcLineItem, VcAddToCart },
    setup: () => ({ args }),
    template: `<VcLineItem v-bind="args">
      <VcAddToCart
        is-active
        is-available
        is-buyable
        is-in-stock
        :available-quantity="999999"
      />
    </VcLineItem>`,
  }),
};

export const QuantityInput: StoryType = {
  args: basicArgs,
  render: (args) => ({
    components: { VcLineItem, VcAddToCart },
    setup: () => ({ args }),
    template: `<VcLineItem v-bind="args">
      <VcAddToCart hide-button />
    </VcLineItem>`,
  }),
};

/** Compact row (narrow container): availability chips on the meta line with the total, extra actions in ⋮. */
export const BadgesAndMenu: StoryType = {
  args: {
    ...basicArgs,
    withImage: true,
    withProperties: true,
    withPrice: true,
    withTotal: true,
    selectable: true,
    removable: true,
  },
  render: (args) => ({
    components: { VcLineItem, VcAddToCart },
    setup: () => ({ args }),
    template: `<div class="@container max-w-sm"><VcLineItem v-bind="args">
      <VcAddToCart hide-button />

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
    </VcLineItem></div>`,
  }),
};

/** Read-only line (order): the compact row shows `quantity × price` and the line total. */
export const ReadonlyQuantity: StoryType = {
  args: {
    ...basicArgs,
    withImage: true,
    withProperties: true,
    withPrice: true,
    withTotal: true,
    quantity: 2,
  },
  render: (args) => ({
    components: { VcLineItem, VcAddToCart },
    setup: () => ({ args }),
    template: `<div class="@container max-w-sm"><VcLineItem v-bind="args">
      <VcAddToCart :model-value="2" hide-button disabled />
    </VcLineItem></div>`,
  }),
};
