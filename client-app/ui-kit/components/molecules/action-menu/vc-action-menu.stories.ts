import { ref } from "vue";
import { VcActionMenu, VcButton, VcMenuItem, VcProductActionsButton } from "..";
import { VcModal } from "../../organisms";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const meta: Meta<typeof VcActionMenu> = {
  title: "Components/Molecules/VcActionMenu",
  component: VcActionMenu,
  args: {
    ariaLabel: "Actions for order CO-1024",
  },
  argTypes: {
    placement: {
      control: "select",
      options: ["bottom-end", "bottom-start", "bottom", "top-end", "top-start", "top", "left", "right"],
    },
  },
  decorators: [() => ({ template: '<div class="flex min-h-52 justify-center"><story /></div>' })],
  parameters: {
    docs: {
      description: {
        component: [
          "A ⋮ button that opens a short menu of actions. For a filter, a choice of options or free content, use `VcDropdownMenu`, `VcSelect` or `VcPopover`.",
          "",
          "- Put `VcMenuItem` rows in the default slot and handle their `click`: the menu closes itself on a choice.",
          "- Focus is back on the trigger before the item's handler runs.",
          "- Keys: Up, Down, Home and End move between the enabled items; Escape closes; Tab closes and moves on from the trigger.",
          "- With no items in the slot (all behind a false `v-if`) nothing renders, not even the button.",
          "- The panel opens in the popover host, so a card, a table or a scroller around the menu does not clip it.",
          "",
          "| Variable (set on `html`) | Classic value |",
          "| --- | --- |",
          "| `--vc-action-menu-bg-color` | additional-50 |",
          "| `--vc-action-menu-radius` | `var(--vc-radius)`, 0.5rem |",
        ].join("\n"),
      },
    },
  },
};

export default meta;
type StoryType = StoryObj<typeof meta>;

const BIND_ARGS = 'v-bind="args"';
const LABEL = 'aria-label="Actions for order CO-1024"';

function source(code: string) {
  return { docs: { source: { code } } };
}

const BASIC = (props: string) => `<VcActionMenu ${props}>
  <VcMenuItem color="secondary" @click="edit">Edit</VcMenuItem>
  <VcMenuItem color="secondary" @click="duplicate">Duplicate</VcMenuItem>
  <VcMenuItem color="danger" @click="remove">Delete</VcMenuItem>
</VcActionMenu>`;

export const Basic: StoryType = {
  render: (args) => ({
    components: { VcActionMenu, VcMenuItem },
    setup: () => ({
      args,
      edit: () => console.log("edit"),
      duplicate: () => console.log("duplicate"),
      remove: () => console.log("remove"),
    }),
    template: BASIC(BIND_ARGS),
  }),
  parameters: source(BASIC(LABEL)),
};

const CUSTOM_TRIGGER = (props: string) => `<VcActionMenu ${props}>
  <template #trigger="{ triggerProps }">
    <VcButton
      v-bind="triggerProps"
      aria-label="Actions for order CO-1024"
      icon="cog"
      color="secondary"
      variant="outline"
      size="sm"
    />
  </template>

  <VcMenuItem color="secondary">Edit</VcMenuItem>
  <VcMenuItem color="secondary">Delete</VcMenuItem>
</VcActionMenu>`;

export const CustomTrigger: StoryType = {
  render: (args) => ({
    components: { VcActionMenu, VcButton, VcMenuItem },
    setup: () => ({ args }),
    template: CUSTOM_TRIGGER(BIND_ARGS),
  }),
  parameters: source(CUSTOM_TRIGGER(LABEL)),
};

const WITH_DISABLED_ITEM = (props: string) => `<VcActionMenu ${props}>
  <VcMenuItem color="secondary" disabled>Approve</VcMenuItem>
  <VcMenuItem color="secondary">Edit</VcMenuItem>
  <VcMenuItem color="secondary">Delete</VcMenuItem>
</VcActionMenu>`;

export const WithDisabledItem: StoryType = {
  render: (args) => ({
    components: { VcActionMenu, VcMenuItem },
    setup: () => ({ args }),
    template: WITH_DISABLED_ITEM(BIND_ARGS),
  }),
  parameters: source(WITH_DISABLED_ITEM(LABEL)),
};

const WITH_PRODUCT_ACTIONS = (props: string) => `<VcActionMenu ${props}>
  <VcProductActionsButton
    icon="heart"
    :active="isInList"
    :aria-label="isInList ? 'Remove from list' : 'Add to list'"
    @click="isInList = !isInList"
  />
  <VcProductActionsButton icon="compare" aria-label="Add to compare" />
</VcActionMenu>`;

/** The same buttons that are icons on a product card are rows here. */
export const WithProductActionsButtons: StoryType = {
  render: (args) => ({
    components: { VcActionMenu, VcProductActionsButton },
    setup: () => ({ args, isInList: ref(false) }),
    template: WITH_PRODUCT_ACTIONS(BIND_ARGS),
  }),
  parameters: source(WITH_PRODUCT_ACTIONS('aria-label="Actions for Oak table"')),
};

const INSIDE_SCROLL_CONTAINER = (props: string) => `<ul class="h-24 w-64 overflow-auto border border-neutral-200">
  <li v-for="order in orders" :key="order" class="flex items-center justify-between p-2">
    {{ order }}

    <VcActionMenu ${props} :aria-label="\`Actions for order \${order}\`">
      <VcMenuItem color="secondary">Edit</VcMenuItem>
      <VcMenuItem color="secondary">Duplicate</VcMenuItem>
      <VcMenuItem color="secondary">Delete</VcMenuItem>
    </VcActionMenu>
  </li>
</ul>`;

export const InsideScrollContainer: StoryType = {
  render: (args) => ({
    components: { VcActionMenu, VcMenuItem },
    setup: () => ({ args, orders: ["CO-1024", "CO-1025", "CO-1026", "CO-1027"] }),
    template: INSIDE_SCROLL_CONTAINER(BIND_ARGS),
  }),
  parameters: source(INSIDE_SCROLL_CONTAINER("").replace("<VcActionMenu  ", "<VcActionMenu ")),
};

const OPENS_MODAL = (props: string) => `<div>
  <VcActionMenu ${props}>
    <VcMenuItem color="secondary">Edit</VcMenuItem>
    <VcMenuItem color="danger" @click="isModalOpen = true">Delete</VcMenuItem>
  </VcActionMenu>

  <VcModal title="Delete the order?" :show="isModalOpen" @close="isModalOpen = false">
    The menu closed itself before this modal opened.
  </VcModal>
</div>`;

export const OpensModal: StoryType = {
  render: (args) => ({
    components: { VcActionMenu, VcMenuItem, VcModal },
    setup: () => ({ args, isModalOpen: ref(false) }),
    template: OPENS_MODAL(BIND_ARGS),
  }),
  parameters: source(OPENS_MODAL(LABEL)),
};

const INSIDE_MODAL = (props: string) => `<div>
  <VcButton @click="isModalOpen = true">Open the order</VcButton>

  <VcModal title="Order CO-1024" :show="isModalOpen" @close="isModalOpen = false">
    <VcActionMenu ${props}>
      <VcMenuItem color="secondary">Edit</VcMenuItem>
      <VcMenuItem color="secondary">Delete</VcMenuItem>
    </VcActionMenu>
  </VcModal>
</div>`;

export const InsideModal: StoryType = {
  render: (args) => ({
    components: { VcActionMenu, VcButton, VcMenuItem, VcModal },
    setup: () => ({ args, isModalOpen: ref(false) }),
    template: INSIDE_MODAL(BIND_ARGS),
  }),
  parameters: source(INSIDE_MODAL(LABEL)),
};
