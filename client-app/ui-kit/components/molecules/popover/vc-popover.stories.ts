import { VcPopover } from "..";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const PLACEMENTS = [
  "top",
  "top-start",
  "top-end",
  "bottom",
  "bottom-start",
  "bottom-end",
  "left",
  "left-start",
  "left-end",
  "right",
  "right-start",
  "right-end",
];

const meta: Meta<typeof VcPopover> = {
  title: "Components/Molecules/VcPopover",
  component: VcPopover,
  parameters: {
    docs: {
      description: {
        component: [
          "A floating panel tied to a trigger. A theme, a design or a component built on it restyles its card through these CSS variables, set on `html` or on the popover; a teleported panel reads only the page's. The `bgColor` and `radius` props win over the first two:",
          "",
          "| Variable | Classic value |",
          "| --- | --- |",
          "| `--vc-popover-bg-color` | none; the arrow: additional-50 |",
          "| `--vc-popover-radius` | `var(--vc-radius)`, 0.5rem |",
          "| `--vc-popover-padding` | 0px; one length for every side, so `0px` rather than `0` |",
          "| `--vc-popover-border-width` | 0px, no border, and 1px in dark; a length, so `0px` rather than `0`. The arrow gets no border |",
          "| `--vc-popover-border-color` | neutral-200, and in dark the preset's `color_vc_popover_border`, else additional-50 mixed with 16% white |",
          "",
          "VcDropdownMenu and VcTooltip set the padding and the border width back to `0px` on their own panels, so a padded card does not pass them on to a dropdown or a tooltip inside it.",
        ].join("\n"),
      },
    },
  },
  argTypes: {
    placement: {
      control: "select",
      options: PLACEMENTS,
      description: "Preferred placement of the popover content",
    },
    disabled: {
      control: "boolean",
      description:
        "Prevents the popover from opening, and closes an open one. For a `dialog` panel it also hands focus back to the trigger once it clears, but only when disabling left focus on the document body.",
    },
    hover: {
      control: "boolean",
      description:
        "Opens the popover on hover and focus instead of click. A hover panel never takes focus, so it cannot carry a dialog the keyboard needs to enter.",
    },
    arrowEnabled: {
      control: "boolean",
      description:
        "Adds a small triangular caret pointing toward the trigger. Note: the effect is subtle — the caret relies on a box-shadow that is partially clipped by the component's overflow:hidden.",
    },
    width: {
      control: "text",
      description: "Width of the popover content panel",
    },
  },
  args: {
    placement: "bottom",
    disabled: false,
    hover: false,
    arrowEnabled: false,
  },
  decorators: [
    () => ({
      template: '<div class="flex justify-center p-16"><story /></div>',
    }),
  ],
};

export default meta;
type StoryType = StoryObj<typeof meta>;

export const Basic: StoryType = {
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcPopover v-bind="args">
      <template #trigger="{ triggerProps }">
        <VcButton v-bind="triggerProps">Click to open</VcButton>
      </template>
      <template #content>
        <div class="rounded bg-additional-50 p-4 shadow-md text-sm">
          Popover content
        </div>
      </template>
    </VcPopover>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcPopover>
            <template #trigger="{ triggerProps }">
              <VcButton v-bind="triggerProps">Click to open</VcButton>
            </template>
            <template #content>
              <div class="rounded bg-additional-50 p-4 shadow-md">Popover content</div>
            </template>
          </VcPopover>
        `,
      },
    },
  },
};

export const Hover: StoryType = {
  args: {
    hover: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcPopover v-bind="args">
      <template #trigger="{ triggerProps }">
        <VcButton v-bind="triggerProps">Hover to open</VcButton>
      </template>
      <template #content>
        <div class="rounded bg-additional-50 p-4 shadow-md text-sm">
          Popover shown on hover
        </div>
      </template>
    </VcPopover>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcPopover hover>
            <template #trigger="{ triggerProps }">
              <VcButton v-bind="triggerProps">Hover to open</VcButton>
            </template>
            <template #content>
              <div class="rounded bg-additional-50 p-4 shadow-md">Popover shown on hover</div>
            </template>
          </VcPopover>
        `,
      },
    },
  },
};

export const Disabled: StoryType = {
  args: {
    disabled: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcPopover v-bind="args">
      <template #trigger="{ triggerProps }">
        <VcButton disabled v-bind="triggerProps">Disabled popover</VcButton>
      </template>
      <template #content>
        <div class="rounded bg-additional-50 p-4 shadow-md text-sm">
          This will never show
        </div>
      </template>
    </VcPopover>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcPopover disabled>
            <template #trigger="{ triggerProps }">
              <VcButton disabled v-bind="triggerProps">Disabled popover</VcButton>
            </template>
            <template #content>
              <div class="rounded bg-additional-50 p-4 shadow-md">This will never show</div>
            </template>
          </VcPopover>
        `,
      },
    },
  },
};

export const Dialog: StoryType = {
  args: {
    role: "dialog",
    ariaLabel: "Filters",
    // Both shipping drawers offset the panel; flush against the trigger the focus ring's top band is
    // painted on the trigger itself, which is what this story exists to show.
    offsetOptions: 8,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcPopover v-bind="args">
      <template #trigger="{ triggerProps }">
        <VcButton v-bind="triggerProps">Open filters</VcButton>
      </template>
      <template #content="{ close }">
        <div class="rounded bg-additional-50 p-4 shadow-md text-sm space-y-3">
          <p>Press Escape here — the panel closes and focus goes back to the trigger.</p>
          <VcButton size="sm" @click="close">Apply</VcButton>
        </div>
      </template>
    </VcPopover>`,
  }),
  parameters: {
    docs: {
      description: {
        story:
          '`role="dialog"` opts the panel into the non-modal dialog contract: it is named by `ariaLabel`, takes focus when it opens, closes on Escape from anywhere in its DOM subtree (teleported content sits outside it), and hands focus back to the trigger on close. The page stays interactive, so no `aria-modal` and no focus trap.',
      },
      source: {
        code: `
          <VcPopover role="dialog" aria-label="Filters" :offset-options="8">
            <template #trigger="{ triggerProps }">
              <VcButton v-bind="triggerProps">Open filters</VcButton>
            </template>
            <template #content="{ close }">
              <div class="rounded bg-additional-50 p-4 shadow-md">
                <VcButton size="sm" @click="close">Apply</VcButton>
              </div>
            </template>
          </VcPopover>
        `,
      },
    },
  },
};

export const TopPlacement: StoryType = {
  args: {
    placement: "top",
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcPopover v-bind="args">
      <template #trigger="{ triggerProps }">
        <VcButton v-bind="triggerProps">Opens above</VcButton>
      </template>
      <template #content>
        <div class="rounded bg-additional-50 p-4 shadow-md text-sm">
          Top placement
        </div>
      </template>
    </VcPopover>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcPopover placement="top">
            <template #trigger="{ triggerProps }">
              <VcButton v-bind="triggerProps">Opens above</VcButton>
            </template>
            <template #content>
              <div class="rounded bg-additional-50 p-4 shadow-md">Top placement</div>
            </template>
          </VcPopover>
        `,
      },
    },
  },
};

export const CustomTokens: StoryType = {
  args: {
    shadow: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcPopover
      v-bind="args"
      class="[--vc-popover-bg-color:var(--color-additional-50)] [--vc-popover-border-color:var(--color-secondary-200)] [--vc-popover-border-width:1px] [--vc-popover-padding:1rem]"
    >
      <template #trigger="{ triggerProps }">
        <VcButton v-bind="triggerProps">Click to open</VcButton>
      </template>
      <template #content>
        <div class="w-56 text-sm">
          The card's background, padding and border come from the popover's CSS variables.
        </div>
      </template>
    </VcPopover>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcPopover
            shadow
            class="[--vc-popover-bg-color:var(--color-additional-50)] [--vc-popover-border-color:var(--color-secondary-200)] [--vc-popover-border-width:1px] [--vc-popover-padding:1rem]"
          >
            <template #trigger="{ triggerProps }">
              <VcButton v-bind="triggerProps">Click to open</VcButton>
            </template>
            <template #content>
              <div class="w-56">Popover content</div>
            </template>
          </VcPopover>
        `,
      },
    },
  },
};
