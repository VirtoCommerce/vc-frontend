import { MAIN_COLORS } from "@/ui-kit/constants";
import { VcEmptyView } from "..";
import { EMPTY_VIEW_DRAWINGS } from "./vc-empty-view-media";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const SIZES: VcEmptyViewSizeType[] = ["auto", "sm", "md", "lg", "xl"];
const VARIANTS: VcEmptyViewVariantType[] = ["empty", "search", "error"];

function selectArg(options: readonly string[], summary = options.join(" | ")) {
  return {
    control: "select" as const,
    options,
    type: { name: "string" as const, required: false },
    table: { type: { summary } },
  };
}

export default {
  title: "Components/Molecules/VcEmptyView",
  component: VcEmptyView,
  argTypes: {
    text: { control: "text" },
    description: { control: "text" },
    hint: { control: "text" },
    size: selectArg(SIZES),
    icon: selectArg([...EMPTY_VIEW_DRAWINGS, "outline-order", "bell"], "VcEmptyViewDrawingType | string"),
    variant: selectArg(VARIANTS),
    color: selectArg(MAIN_COLORS),
  },
  parameters: {
    docs: {
      description: {
        component:
          "What a place shows when it has nothing to show. `variant` picks the artwork and its colour: `empty` shows " +
          "`icon` (a drawing name, or any VcIcon glyph), `search` and `error` show their own. `color` recolours the " +
          "medallion only. At sm and md a medallion carries the glyph; at lg and xl the drawing takes its place. " +
          "The medallion reads the `--vc-empty-view-*` tokens and the drawings the `--vc-drawing-*` ones: see " +
          '"VcEmptyView colour tokens" and "Drawing colour tokens" in `client-app/assets/styles/README.md`.',
      },
    },
  },
} as Meta<typeof VcEmptyView>;

type StoryType = StoryObj<typeof VcEmptyView>;

export const Basic: StoryType = {
  args: {
    icon: "orders",
    text: "No orders yet",
    description: "Orders you place will appear here.",
  },
  parameters: {
    docs: {
      source: {
        code: `
          <VcEmptyView icon="orders" text="No orders yet" description="Orders you place will appear here." />
        `,
      },
    },
  },
};

export const Sizes: StoryType = {
  render: () => ({
    setup: () => ({ sizes: ["sm", "md", "lg", "xl"] }),
    template: `
      <div class="flex flex-col gap-6">
        <div v-for="size in sizes" :key="size" class="rounded-[--vc-radius] border border-neutral-200">
          <VcEmptyView
            :size="size"
            icon="lists"
            text="No lists yet"
            description="Create a list to save products you buy often and reorder them in one click."
          >
            <template #button>
              <VcButton :size="size === 'sm' ? 'sm' : 'md'">Create list</VcButton>
            </template>
          </VcEmptyView>
        </div>
      </div>
    `,
  }),
  parameters: {
    docs: {
      description: {
        story:
          "sm and md show the drawing's glyph in a medallion and never fetch the drawing; lg and xl show the drawing. " +
          "Below the md breakpoint lg shows as md, and xl as lg with a 2rem vertical padding.",
      },
      source: {
        code: `
          <VcEmptyView size="md" icon="lists" text="No lists yet" description="Create a list to save products.">
            <template #button>
              <VcButton>Create list</VcButton>
            </template>
          </VcEmptyView>
        `,
      },
    },
  },
};

export const AutoSize: StoryType = {
  render: () => ({
    setup: () => ({ widths: ["22rem", "45rem", "70rem"] }),
    template: `
      <div class="flex flex-col gap-6">
        <div v-for="width in widths" :key="width" class="rounded-[--vc-radius] border border-neutral-200" :style="{ width }">
          <VcEmptyView icon="orders" text="No orders yet" description="Orders you place will appear here." />
        </div>
      </div>
    `,
  }),
  parameters: {
    docs: {
      description: {
        story:
          "`auto` needs a parent that gives it a width: in a shrink-to-fit parent it has none to measure, so pass an " +
          "explicit size there. It shows sm below 36rem of that width, md below 64rem and lg above.",
      },
      source: {
        code: `
          <VcEmptyView icon="orders" text="No orders yet" description="Orders you place will appear here." />
        `,
      },
    },
  },
};

export const Variants: StoryType = {
  render: () => ({
    setup: () => ({ variants: VARIANTS }),
    template: `
      <div class="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-4">
        <div v-for="variant in variants" :key="variant" class="rounded-[--vc-radius] border border-neutral-200">
          <VcEmptyView size="lg" :variant="variant" icon="orders" :text="variant" description="The icon counts only for empty." />
        </div>
      </div>
    `,
  }),
  parameters: {
    docs: {
      description: {
        story:
          "`search` and `error` show their own artwork and ignore `icon`, so one view can follow the search state " +
          "while `icon` stays the same.",
      },
      source: {
        code: `
          <VcEmptyView
            :variant="keyword ? 'search' : 'empty'"
            icon="orders"
            :text="keyword ? 'No orders match your search' : 'No orders yet'"
          />
        `,
      },
    },
  },
};

export const Drawings: StoryType = {
  render: () => ({
    setup: () => ({ drawings: EMPTY_VIEW_DRAWINGS }),
    template: `
      <div class="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">
        <div v-for="drawing in drawings" :key="drawing" class="rounded-[--vc-radius] border border-neutral-200">
          <VcEmptyView size="lg" :icon="drawing" :text="drawing" />
        </div>
      </div>
    `,
  }),
  parameters: {
    docs: {
      description: {
        story:
          "Every drawing an `icon` can name. At sm and md each shows its own glyph in the medallion. A search with " +
          'no results is `variant="search"`, not `icon="nothing-found"`.',
      },
      source: {
        code: `
          <VcEmptyView size="lg" icon="coupons" text="No coupons yet" />
        `,
      },
    },
  },
};

export const Colors: StoryType = {
  render: () => ({
    setup: () => ({ colors: MAIN_COLORS }),
    template: `
      <div class="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">
        <div v-for="color in colors" :key="color" class="rounded-[--vc-radius] border border-neutral-200">
          <VcEmptyView size="md" icon="notifications" :color="color" :text="color" />
        </div>
      </div>
    `,
  }),
  parameters: {
    docs: {
      description: {
        story: "`color` recolours the medallion, for any variant. Drawings keep their own colours.",
      },
      source: {
        code: `
          <VcEmptyView icon="notifications" color="secondary" text="You're all caught up" />
        `,
      },
    },
  },
};

export const StatusPage: StoryType = {
  render: () => ({
    template: `
      <VcEmptyView
        size="xl"
        icon="not-found"
        description="The page may have moved or the link is out of date."
        hint="Error code: 404"
      >
        <template #text>
          <h1>Page not found</h1>
        </template>

        <template #button>
          <VcButton to="/" variant="outline" color="secondary">Go to homepage</VcButton>
        </template>
      </VcEmptyView>
    `,
  }),
  parameters: {
    docs: {
      description: {
        story: "A page of its own puts its `<h1>` in `#text`; the heading takes the title's size.",
      },
      source: {
        code: `
          <VcEmptyView
            size="xl"
            icon="not-found"
            description="The page may have moved or the link is out of date."
            hint="Error code: 404"
          >
            <template #text>
              <h1>Page not found</h1>
            </template>

            <template #button>
              <VcButton to="/" variant="outline" color="secondary">Go to homepage</VcButton>
            </template>
          </VcEmptyView>
        `,
      },
    },
  },
};

export const CustomMedia: StoryType = {
  render: () => ({
    template: `
      <VcEmptyView text="Your gift is on its way">
        <template #icon>
          <VcIcon name="gift" :size="96" color="success" />
        </template>
      </VcEmptyView>
    `,
  }),
  parameters: {
    docs: {
      description: {
        story:
          "`#icon` replaces the whole media. Its content is not hidden from assistive technology: give an image its " +
          "alt text, or hide a decorative one yourself.",
      },
      source: {
        code: `
          <VcEmptyView text="Your gift is on its way">
            <template #icon>
              <VcIcon name="gift" :size="96" color="success" />
            </template>
          </VcEmptyView>
        `,
      },
    },
  },
};
