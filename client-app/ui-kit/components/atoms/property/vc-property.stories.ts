import { VcProperty } from "..";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const meta: Meta<typeof VcProperty> = {
  title: "Components/Atoms/VcProperty",
  component: VcProperty,
  render: (args) => ({
    setup: () => ({ args }),
    template: '<VcProperty v-bind="args">Value</VcProperty>',
  }),
};

export default meta;
type StoryType = StoryObj<typeof meta>;

export const Basic: StoryType = {
  args: {
    label: "Label",
  },
  parameters: {
    docs: {
      source: {
        code: `<VcProperty label="Label">Value</VcProperty>`,
      },
    },
  },
};

/** A compact host lays properties out inline: `--vc-property-columns` sets the columns, `--vc-property-dots-display: none` drops the dotted leader. */
export const Inline: StoryType = {
  render: () => ({
    template: `<div class="flex flex-wrap gap-x-3 [--vc-property-columns:auto_auto] [--vc-property-dots-display:none]">
      <VcProperty label="Brand">Fabory</VcProperty>
      <VcProperty label="Finish">Zinc plated</VcProperty>
    </div>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
<div class="[--vc-property-columns:auto_auto] [--vc-property-dots-display:none]">
  <VcProperty label="Brand">Fabory</VcProperty>
  <VcProperty label="Finish">Zinc plated</VcProperty>
</div>
        `,
      },
    },
  },
};
