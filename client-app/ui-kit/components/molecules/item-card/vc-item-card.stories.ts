import { ref } from "vue";
import { VcBadge } from "@/ui-kit/components/atoms";
import { VcActionMenu, VcButton, VcChip, VcInput, VcItemCard, VcMenuItem } from "..";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const meta: Meta<typeof VcItemCard> = {
  title: "Components/Molecules/VcItemCard",
  component: VcItemCard,
  argTypes: {
    target: { control: "inline-radio", options: ["_self", "_blank"] },
  },
  decorators: [() => ({ template: '<div class="max-w-md"><story /></div>' })],
  parameters: {
    docs: {
      description: {
        component: [
          "One item of a list: an order, an address, a member. For products use `VcProductCard` or `VcLineItem`.",
          "",
          "- With `to` or `externalLink` the whole card is a link named by its title. Only `#actions` and the default slot lie above that link, so controls work there; `#prepend`, `#description`, `#value` and `#status` lie under it, so keep controls and tooltips out of them.",
          "- `title` takes one line and is cut with an ellipsis; the full text is in the native tooltip. Touch screens have no tooltip: when the card has no link to open, keep a long text in `description`, or in `#title`, which wraps.",
          "- `@click` on a card without a link works with a mouse only. To open something, use `to`, or put a button in `#title`.",
          "- The card has no expand control and no selection control of its own.",
          "- `disabled` dims the card and drops its link; disable the controls in your slots yourself. The dimming is visual only: give the reason as text too, for example in `#status`.",
          "- In a table, use it in `#mobile-item` with `mobile-cards` (see VcTable, Mobile Cards).",
          "",
          "| Variable | Classic value |",
          "| --- | --- |",
          "| `--vc-item-card-radius` | `var(--vc-radius)`, 0.5rem |",
          "| `--vc-item-card-padding` | 0.875rem |",
          "| `--vc-item-card-bg-color` | additional-50 |",
          "| `--vc-item-card-border-color` | neutral-200 |",
          "| `--vc-item-card-divider-color` | neutral-200 |",
          "| `--vc-item-card-hover-shadow` | the `shadow-md` parts; none in dark mode |",
          "| `--vc-item-card-hover-border-color` | the border colour; neutral-300 in dark mode |",
        ].join("\n"),
      },
    },
  },
};

export default meta;
type StoryType = StoryObj<typeof meta>;

const components = { VcActionMenu, VcBadge, VcButton, VcChip, VcInput, VcItemCard, VcMenuItem };

function story(template: string, setup: () => Record<string, unknown> = () => ({})): StoryType {
  return {
    render: () => ({ components, setup, template }),
    parameters: { docs: { source: { code: template } } },
  };
}

export const Basic: StoryType = {
  args: {
    title: "CO-1024",
    description: "Dec 1, 2026",
    value: "$1,240.00",
    meta: [{ icon: "map-pin", hiddenLabel: "Ship to", text: "Austin, TX" }],
  },
  render: (args) => ({
    components,
    setup: () => ({ args }),
    template: '<VcItemCard v-bind="args" />',
  }),
};

export const Link = story(`<VcItemCard
  title="CO-1024"
  to="/some/link"
  description="Dec 1, 2026"
  value="$1,240.00"
  :meta="[{ icon: 'map-pin', hiddenLabel: 'Ship to', text: 'Austin, TX' }]"
>
  <template #status>
    <VcChip color="success" variant="outline" size="sm" rounded>Completed</VcChip>
  </template>
</VcItemCard>`);

export const WithInitials = story(`<VcItemCard
  title="Ann Lee"
  initials="AL"
  description="ann.lee@example.com"
  :meta="[{ icon: 'shield-check', hiddenLabel: 'Role', text: 'Purchasing agent' }]"
>
  <template #status>
    <VcChip color="success" variant="outline" size="sm" rounded>Active</VcChip>
  </template>
</VcItemCard>`);

export const WithActionMenu = story(
  `<VcItemCard title="CO-1024" to="/some/link" description="Dec 1, 2026" value="$1,240.00">
  <template #actions>
    <VcActionMenu aria-label="Actions for order CO-1024">
      <VcMenuItem color="secondary" @click="edit">Edit</VcMenuItem>
      <VcMenuItem color="danger" @click="remove">Delete</VcMenuItem>
    </VcActionMenu>
  </template>
</VcItemCard>`,
  () => ({ edit: () => console.log("edit"), remove: () => console.log("remove") }),
);

export const CustomTitle = story(`<VcItemCard description="Dec 1, 2026, 10:24">
  <template #prepend>
    <VcBadge color="danger" size="xs" rounded role="img" aria-label="Unread" />
  </template>

  <template #title>
    <p>Your order <a class="text-[--link-color]" href="#">CO-1024</a> has been shipped and arrives on Friday.</p>
  </template>

  <template #actions>
    <VcButton aria-label="Mark as read" icon="check" color="secondary" variant="ghost" size="sm" />
  </template>
</VcItemCard>`);

export const WithContent = story(
  `<VcItemCard title="CO-1024" to="/some/link" value="$1,240.00">
  <VcInput v-model="quantity" label="Quantity" type="number" min="1" size="sm" />

  <template #status>
    <VcChip color="info" variant="outline" size="sm" rounded>In stock</VcChip>
  </template>
</VcItemCard>`,
  () => ({ quantity: ref(1) }),
);

export const SeveralTotals = story(`<VcItemCard title="Invoice 7781" description="Due Dec 31, 2026">
  <template #value>
    <div>$1,240.00</div>
    <div class="text-xs font-normal text-neutral-600">Paid $240.00</div>
  </template>
</VcItemCard>`);

export const SeveralMetaItems = story(`<div class="w-80 max-w-full">
  <VcItemCard
    title="Main warehouse"
    description="1200 Longstreet Boulevard, Building 14, Austin, TX 78701"
    :meta="[
      { icon: 'mail', hiddenLabel: 'Email', text: 'receiving.department.north@subsidiary.example-corporation.com' },
      { icon: 'phone', hiddenLabel: 'Phone', text: '+1 (512) 555-0147, extension 20416, weekdays from 8 to 17' },
      { icon: 'office-building', hiddenLabel: 'Organization', text: 'North America Distribution and Logistics Holding' },
    ]"
  />
</div>`);

export const LongText = story(`<div class="w-80 max-w-full">
  <VcItemCard
    title="PurchaseOrder_2026_12_01_NorthAmericaDistribution_0000001024"
    to="/some/link"
    description="a.very.long.mailbox.name.without.any.spaces@subsidiary.example-corporation.com"
    value="$1,240,000.00"
    :meta="[
      { icon: 'map-pin', hiddenLabel: 'Ship to', text: '1200 Longstreet Boulevard, Building 14, Austin, TX' },
      { icon: 'mail', hiddenLabel: 'Email', text: 'receiving.department.north@subsidiary.example-corporation.com' },
    ]"
    initials="PO"
  >
    <template #actions>
      <VcActionMenu aria-label="Actions for the purchase order">
        <VcMenuItem color="secondary">Edit</VcMenuItem>
      </VcActionMenu>
    </template>

    <template #status>
      <VcChip color="warning" variant="outline" size="sm" rounded>Pending</VcChip>
    </template>
  </VcItemCard>
</div>`);

export const StatusOnItsOwnRow = story(`<div class="w-72 max-w-full">
  <VcItemCard
    title="5 River Parkway"
    description="Hillview, Illinois, United States, 62701"
    :meta="[{ icon: 'phone', hiddenLabel: 'Phone', text: '+1 555 0101, ext. 2040' }]"
  >
    <template #status>
      <VcChip color="warning" variant="outline" size="sm" icon="star" rounded>Default</VcChip>
      <VcChip variant="outline" size="sm" icon="whishlist" rounded>Favorite</VcChip>
    </template>
  </VcItemCard>
</div>`);

export const Disabled = story(`<VcItemCard
  title="CO-1024"
  to="/some/link"
  description="Dec 1, 2026"
  value="$1,240.00"
  disabled
>
  <template #actions>
    <VcButton aria-label="Edit order CO-1024" icon="pencil" color="secondary" variant="ghost" size="sm" disabled />
  </template>

  <template #status>
    <VcChip variant="outline" size="sm" rounded>No longer available</VcChip>
  </template>
</VcItemCard>`);
