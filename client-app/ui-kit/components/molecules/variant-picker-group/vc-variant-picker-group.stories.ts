import { ref } from "vue";
import { productImageMocks } from "@/ui-kit/mocks";
import { VcVariantPickerGroup } from "..";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const [image1, image2, image3, image4, image5] = productImageMocks;

const meta: Meta<typeof VcVariantPickerGroup> = {
  title: "Components/Molecules/VcVariantPickerGroup",
  component: VcVariantPickerGroup,
  argTypes: {
    modelValue: {
      control: "object",
      description: "Selected value (string) or array of selected values (string[])",
    },
    columns: {
      control: "inline-radio",
      options: [1, 2, 3, 4],
      table: { type: { summary: "1 | 2 | 3 | 4" } },
    },
    fullWidth: {
      control: "boolean",
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Keyboard in a single-choice group (a radio group): the group is one Tab stop. Tab enters on the selected " +
          "picker, or on the first shown one while none is selected or truncation hides the selected one, and the " +
          "next Tab goes to the +N button or leaves the group. The arrow keys move the focus between the shown " +
          "pickers and wrap at the ends: Down and Right go forward, Up and Left back (in RTL Right goes back and " +
          "Left forward); Home and End go to the first and the last. An arrow only moves the focus: Space or Enter " +
          "selects the focused picker.\n\n" +
          "Keyboard in a `multiple` group (checkboxes): every picker is a Tab stop. Tab and Shift+Tab step through " +
          "the shown pickers and the +N button, and so do the arrow keys, which stop at the ends and swap Left and " +
          "Right in RTL as above; Space or Enter toggles the focused picker.\n\n" +
          "The +N button is a Tab stop after the pickers. Enter and Space on it show the hidden pickers and focus " +
          "the first of them.\n\n" +
          "Pickers may sit at any depth of the slot, in your own elements or components: the selection and the " +
          "keyboard follow every picker. `corner` content on any of them makes the group keep room for it at its " +
          "edges and between the slot's top-level elements; between pickers wrapped together, your wrapper must keep it (see the `corner` slot of VcVariantPicker). " +
          "`truncate`, its +N count and `columns` work on the slot's top-level elements: an element that holds " +
          "several pickers is laid out, hidden and counted as one.",
      },
    },
  },
  args: {
    modelValue: "",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      const items = [
        {
          label: "Red",
          value: "red",
          isAvailable: true,
        },
        {
          label: "Blue",
          value: "blue",
          isAvailable: true,
        },
        {
          label: "Green",
          value: "green",
          isAvailable: false,
        },
        {
          label: "Yellow",
          value: "yellow",
          isAvailable: false,
        },
        {
          label: "Orange",
          value: "orange",
          isAvailable: true,
        },
      ];

      return { args, items, model };
    },
    template: `
      <div class="mb-3">Selected: {{ model }}</div>

      <VcVariantPickerGroup v-bind="args" v-model="model">
        <VcVariantPicker v-for="item in items" v-bind="item" />
      </VcVariantPickerGroup>
    `,
  }),
};

export default meta;
type StoryType = StoryObj<typeof meta>;

export const Basic: StoryType = {
  args: {
    type: "color",
    multiple: false,
    modelValue: "red",
  },
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" :model-value="model" v-model="model">
            <VcVariantPicker v-for="item in items" v-bind="item" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const Images: StoryType = {
  args: {
    type: "image",
    multiple: false,
    modelValue: image1,
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      return { args, model, images: productImageMocks };
    },
    template: `
      <div class="mb-3">Selected: {{ model }}</div>

      <VcVariantPickerGroup v-model="model" v-bind="args">
        <VcVariantPicker type="image" :value="images[0]" is-available />
        <VcVariantPicker type="image" :value="images[1]" is-available />
        <VcVariantPicker type="image" :value="images[2]" />
        <VcVariantPicker type="image" :value="images[3]" />
        <VcVariantPicker type="image" :value="images[4]" is-available />
      </VcVariantPickerGroup>
    `,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="image" v-model="model">
            <VcVariantPicker type="image" value="https://example.com/product-1.webp" is-available />
            <VcVariantPicker type="image" value="https://example.com/product-2.webp" is-available />
            <VcVariantPicker type="image" value="https://example.com/product-3.webp" />
            <VcVariantPicker type="image" value="https://example.com/product-4.webp" />
            <VcVariantPicker type="image" value="https://example.com/product-5.webp" is-available />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const Texts: StoryType = {
  args: {
    type: "text",
    multiple: false,
    modelValue: "Size: XS",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      return { args, model };
    },
    template: `
      <div class="mb-3">Selected: {{ model }}</div>

      <VcVariantPickerGroup v-model="model" v-bind="args">
        <VcVariantPicker type="text" value="Size: XS" is-available />
        <VcVariantPicker type="text" value="Size: SM" is-available />
        <VcVariantPicker type="text" value="Size: MD" />
        <VcVariantPicker type="text" value="Size: LG" />
        <VcVariantPicker type="text" value="Size: XL" is-available />
      </VcVariantPickerGroup>
    `,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="text" v-model="model">
            <VcVariantPicker type="text" value="Size: XS" is-available />
            <VcVariantPicker type="text" value="Size: SM" is-available />
            <VcVariantPicker type="text" value="Size: MD" />
            <VcVariantPicker type="text" value="Size: LG" />
            <VcVariantPicker type="text" value="Size: XL" is-available />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const Multiselect: StoryType = {
  args: {
    type: "color",
    multiple: true,
    modelValue: [],
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? (args.multiple ? [] : ""));

      return {
        args,
        model,
      };
    },
    template: `
      <div>
        <div class="mb-4">
          <strong>Selected values: </strong>
          <span v-if="Array.isArray(model) && model.length === 0" class="text-gray-500">Nothing selected</span>
          <span v-else-if="Array.isArray(model)" class="text-blue-600">{{ model.join(', ') }}</span>
          <span v-else class="text-blue-600">{{ model }}</span>
        </div>

        <VcVariantPickerGroup v-model="model" v-bind="args">
          <VcVariantPicker value="red" is-available />
          <VcVariantPicker value="blue" is-available />
          <VcVariantPicker value="green" />
          <VcVariantPicker value="yellow" />
        </VcVariantPickerGroup>
      </div>
    `,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" multiple v-model="model">
            <VcVariantPicker value="red" is-available />
            <VcVariantPicker value="blue" is-available />
            <VcVariantPicker value="green" />
            <VcVariantPicker value="yellow" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const SingleSelect: StoryType = {
  args: {
    type: "color",
    multiple: false,
    modelValue: "red",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? (args.multiple ? [] : ""));

      return {
        args,
        model,
      };
    },
    template: `
      <div>
        <div class="mb-4">
          <strong>Selected values: </strong>
          <span v-if="Array.isArray(model) && model.length === 0" class="text-gray-500">Nothing selected</span>
          <span v-else-if="Array.isArray(model)" class="text-blue-600">{{ model.join(', ') }}</span>
          <span v-else class="text-blue-600">{{ model }}</span>
        </div>

        <VcVariantPickerGroup v-model="model" v-bind="args">
          <VcVariantPicker value="red" is-available />
          <VcVariantPicker value="blue" is-available />
          <VcVariantPicker value="green" />
          <VcVariantPicker value="yellow" />
        </VcVariantPickerGroup>
      </div>
    `,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" v-model="model">
            <VcVariantPicker value="red" is-available />
            <VcVariantPicker value="blue" is-available />
            <VcVariantPicker value="green" />
            <VcVariantPicker value="yellow" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const ShowMoreButton: StoryType = {
  args: {
    type: "color",
    multiple: false,
    truncate: true,
    modelValue: "",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      const items = [
        { value: "red", isAvailable: true },
        { value: "blue", isAvailable: true },
        { value: "yellow", isAvailable: false },
        { value: "orange", isAvailable: true },
        { value: "purple", isAvailable: true },
        { value: "pink", isAvailable: true },
        { value: "brown", isAvailable: false },
        { value: "gray", isAvailable: false },
        { value: "black", isAvailable: true },
        { value: "white", isAvailable: true },
        { value: "cyan", isAvailable: true },
        { value: "magenta", isAvailable: false },
        { value: "lime", isAvailable: false },
        { value: "teal", isAvailable: true },
        { value: "navy", isAvailable: true },
        { value: "maroon", isAvailable: true },
        { value: "olive", isAvailable: false },
        { value: "silver", isAvailable: false },
        { value: "gold", isAvailable: true },
        { value: "#FF5733", isAvailable: true },
        { value: "#33FF57", isAvailable: true },
        { value: "#3357FF", isAvailable: false },
        { value: "#FF33F5", isAvailable: false },
        { value: "#F5FF33", isAvailable: true },
        { value: "#33FFF5", isAvailable: true },
        { value: "#FF8C33", isAvailable: true },
        { value: "#8C33FF", isAvailable: false },
        { value: "#33FF8C", isAvailable: false },
        { value: "#FF3333", isAvailable: true },
        { value: "rgb(255,102,51)", isAvailable: true },
        { value: "rgb(102,255,51)", isAvailable: true },
        { value: "rgb(51,102,255)", isAvailable: false },
        { value: "rgb(255,51,204)", isAvailable: false },
        { value: "rgb(204,255,51)", isAvailable: true },
        { value: "rgb(51,255,204)", isAvailable: true },
        { value: "rgb(153,76,0)", isAvailable: true },
        { value: "rgb(76,0,153)", isAvailable: false },
        { value: "rgb(0,153,76)", isAvailable: false },
        { value: "rgb(153,0,76)", isAvailable: true },
        { value: "crimson", isAvailable: true },
        { value: "coral", isAvailable: true },
        { value: "salmon", isAvailable: false },
        { value: "tomato", isAvailable: false },
        { value: "orangered", isAvailable: true },
        { value: "chocolate", isAvailable: true },
        { value: "peru", isAvailable: true },
        { value: "tan", isAvailable: false },
        { value: "khaki", isAvailable: false },
        { value: "wheat", isAvailable: true },
        { value: "beige", isAvailable: true },
        { value: "ivory", isAvailable: true },
        { value: "lavender", isAvailable: false },
        { value: "plum", isAvailable: false },
        { value: "violet", isAvailable: true },
        { value: "indigo", isAvailable: true },
        { value: "turquoise", isAvailable: true },
        { value: "aqua", isAvailable: false },
        { value: "darkgreen", isAvailable: false },
        { value: "forestgreen", isAvailable: true },
      ];
      return { args, model, items };
    },
    template: `<VcVariantPickerGroup v-model="model" v-bind="args">
    <VcVariantPicker v-for="(item, index) in items" :key="index" type="color" :value="item.value" :is-available="item.isAvailable" />
  </VcVariantPickerGroup>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" truncate v-model="model">
            <VcVariantPicker v-for="item in items" :key="item.value" type="color" :value="item.value" :is-available="item.isAvailable" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const MixedWidths: StoryType = {
  args: {
    truncate: true,
    name: "mixed-widths",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      const items = [
        { value: "XS", isAvailable: true },
        { value: "Small Size", isAvailable: true },
        { value: "Medium", isAvailable: false },
        { value: "Large with Extra Text", isAvailable: false },
        { value: "XL", isAvailable: true },
        { value: "XXL Extended Size", isAvailable: true },
        { value: "Custom Size with Very Long Text", isAvailable: true },
        { value: "S", isAvailable: false },
        { value: "Another Medium Size", isAvailable: false },
        { value: "XXXL Super Large", isAvailable: true },
        { value: "Tiny", isAvailable: true },
        { value: "Ultra-Wide Extended Size Option", isAvailable: true },
        { value: "A", isAvailable: false },
        { value: "B", isAvailable: false },
        { value: "Super Extra Large Size", isAvailable: true },
        { value: "Mega Ultra Wide Size with Maximum Text Length for Testing", isAvailable: true },
        { value: "C", isAvailable: false },
        { value: "Mini", isAvailable: false },
        { value: "Extended Premium Size Option", isAvailable: true },
        { value: "L", isAvailable: true },
        { value: "Professional Grade Extended Size", isAvailable: true },
        { value: "Z", isAvailable: false },
        { value: "Compact", isAvailable: false },
        { value: "Enterprise Level Maximum Size Configuration", isAvailable: true },
        { value: "Q", isAvailable: true },
        { value: "Micro Size", isAvailable: true },
        { value: "Premium Plus Extended", isAvailable: false },
        { value: "W", isAvailable: false },
        { value: "Ultimate Super Extra Large Premium Size", isAvailable: true },
        { value: "Nano", isAvailable: true },
        { value: "Commercial Grade Professional Extended Size Option with Maximum Width", isAvailable: true },
        { value: "E", isAvailable: false },
        { value: "Regular Standard", isAvailable: false },
        { value: "Industrial Premium Size", isAvailable: true },
        { value: "R", isAvailable: true },
        { value: "Gigantic Ultra Wide Professional Grade Enterprise Level Size", isAvailable: true },
      ];
      return { args, model, items };
    },
    template: `<VcVariantPickerGroup v-model="model" v-bind="args">
      <VcVariantPicker v-for="(item, index) in items" :key="index" type="text" :value="item.value" :is-available="item.isAvailable" />
    </VcVariantPickerGroup>`,
  }),
};

export const MixedTypes: StoryType = {
  args: {
    multiple: false,
    truncate: true,
    modelValue: "",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      const items = [
        { type: "color", value: "red", isAvailable: true },
        { type: "text", value: "Small Text", isAvailable: true },
        { type: "image", value: image1, isAvailable: false },
        { type: "text", value: "Very Long Text Option Here", isAvailable: false },
        { type: "color", value: "green", isAvailable: true },
        { type: "text", value: "A", isAvailable: true },
        { type: "image", value: image2, isAvailable: true },
        { type: "text", value: "Extended Size Name", isAvailable: true },
        { type: "color", value: "yellow", isAvailable: false },
        { type: "text", value: "XL", isAvailable: false },
        { type: "image", value: image3, isAvailable: true },
        { type: "text", value: "Ultra-Wide Option with Maximum Text Length", isAvailable: true },
        { type: "color", value: "orange", isAvailable: true },
        { type: "text", value: "S", isAvailable: true },
        { type: "image", value: image4, isAvailable: false },
        { type: "color", value: "purple", isAvailable: true },
        { type: "text", value: "Mega Wide Professional Enterprise Level Option", isAvailable: false },
        { type: "color", value: "pink", isAvailable: false },
        { type: "image", value: image5, isAvailable: true },
        { type: "text", value: "B", isAvailable: true },
        { type: "color", value: "teal", isAvailable: true },
        { type: "text", value: "Premium Grade Extended", isAvailable: false },
        { type: "image", value: image1, isAvailable: false },
        { type: "color", value: "brown", isAvailable: false },
        { type: "text", value: "Z", isAvailable: true },
        {
          type: "text",
          value: "Commercial Professional Ultra Wide Text Option with Maximum Length",
          isAvailable: true,
        },
        { type: "image", value: image2, isAvailable: false },
        { type: "color", value: "gray", isAvailable: false },
        { type: "text", value: "Tiny", isAvailable: false },
        { type: "color", value: "black", isAvailable: true },
        { type: "image", value: image3, isAvailable: true },
        { type: "text", value: "Industrial Grade Maximum Size Configuration", isAvailable: true },
        { type: "color", value: "white", isAvailable: false },
        { type: "text", value: "C", isAvailable: false },
        { type: "image", value: image4, isAvailable: true },
        { type: "color", value: "cyan", isAvailable: true },
        { type: "text", value: "Ultimate Professional Enterprise Level Ultra Wide Premium Option", isAvailable: true },
        { type: "color", value: "magenta", isAvailable: false },
        { type: "image", value: image5, isAvailable: false },
        { type: "text", value: "Q", isAvailable: false },
        { type: "color", value: "lime", isAvailable: true },
        { type: "text", value: "Gigantic Commercial Grade Professional Extended Size", isAvailable: false },
        { type: "image", value: image1, isAvailable: true },
        { type: "color", value: "blue", isAvailable: false },
        { type: "text", value: "Extra Wide Professional Commercial Text", isAvailable: true },
        { type: "image", value: image2, isAvailable: false },
      ];
      return { args, model, items };
    },
    template: `<VcVariantPickerGroup v-model="model" v-bind="args">
      <VcVariantPicker v-for="(item, index) in items" :key="index" :type="item.type" :value="item.value" :is-available="item.isAvailable" />
    </VcVariantPickerGroup>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup truncate v-model="model">
            <VcVariantPicker v-for="item in items" :key="item.value" :type="item.type" :value="item.value" :is-available="item.isAvailable" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const OneRow: StoryType = {
  args: {
    type: "text",
    multiple: false,
    truncate: true,
    maxRows: 1,
    modelValue: "",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      const items = [
        { value: "XS", isAvailable: true },
        { value: "Small Size", isAvailable: true },
        { value: "Medium", isAvailable: false },
        { value: "Large with Extra Text", isAvailable: false },
        { value: "XL", isAvailable: true },
        { value: "XXL Extended Size", isAvailable: true },
        { value: "Custom Size with Very Long Text", isAvailable: true },
        { value: "S", isAvailable: false },
        { value: "Another Medium Size", isAvailable: false },
        { value: "XXXL Super Large", isAvailable: true },
        { value: "Tiny", isAvailable: true },
        { value: "Ultra-Wide Extended Size Option", isAvailable: true },
        { value: "A", isAvailable: false },
        { value: "B", isAvailable: false },
        { value: "Super Extra Large Size", isAvailable: true },
        { value: "Mega Ultra Wide Size with Maximum Text Length for Testing", isAvailable: true },
        { value: "C", isAvailable: false },
        { value: "Mini", isAvailable: false },
        { value: "Extended Premium Size Option", isAvailable: true },
        { value: "L", isAvailable: true },
        { value: "Professional Grade Extended Size", isAvailable: true },
        { value: "Z", isAvailable: false },
        { value: "Compact", isAvailable: false },
        { value: "Enterprise Level Maximum Size Configuration", isAvailable: true },
        { value: "Q", isAvailable: true },
        { value: "Micro Size", isAvailable: true },
        { value: "Premium Plus Extended", isAvailable: false },
        { value: "W", isAvailable: false },
        { value: "Ultimate Super Extra Large Premium Size", isAvailable: true },
        { value: "Nano", isAvailable: true },
        { value: "Commercial Grade Professional Extended Size Option with Maximum Width", isAvailable: true },
        { value: "E", isAvailable: false },
        { value: "Regular Standard", isAvailable: false },
        { value: "Industrial Premium Size", isAvailable: true },
        { value: "R", isAvailable: true },
        { value: "Gigantic Ultra Wide Professional Grade Enterprise Level Size", isAvailable: true },
      ];
      return { args, model, items };
    },
    template: `<VcVariantPickerGroup v-model="model" v-bind="args">
      <VcVariantPicker v-for="(item, index) in items" :key="index" type="text" :value="item.value" :is-available="item.isAvailable" />
    </VcVariantPickerGroup>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="text" truncate max-rows="1" v-model="model">
            <VcVariantPicker v-for="item in items" :key="item.value" type="text" :value="item.value" :is-available="item.isAvailable" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const ThreeRows: StoryType = {
  args: {
    type: "color",
    multiple: false,
    truncate: true,
    maxRows: 3,
    modelValue: "",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      const items = [
        { value: "red", isAvailable: true },
        { value: "blue", isAvailable: true },
        { value: "yellow", isAvailable: false },
        { value: "orange", isAvailable: true },
        { value: "purple", isAvailable: true },
        { value: "pink", isAvailable: true },
        { value: "brown", isAvailable: false },
        { value: "gray", isAvailable: false },
        { value: "black", isAvailable: true },
        { value: "white", isAvailable: true },
        { value: "cyan", isAvailable: true },
        { value: "magenta", isAvailable: false },
        { value: "lime", isAvailable: false },
        { value: "teal", isAvailable: true },
        { value: "navy", isAvailable: true },
        { value: "maroon", isAvailable: true },
        { value: "olive", isAvailable: false },
        { value: "silver", isAvailable: false },
        { value: "gold", isAvailable: true },
        { value: "#FF5733", isAvailable: true },
        { value: "#33FF57", isAvailable: true },
        { value: "#3357FF", isAvailable: false },
        { value: "#FF33F5", isAvailable: false },
        { value: "#F5FF33", isAvailable: true },
        { value: "#33FFF5", isAvailable: true },
        { value: "#FF8C33", isAvailable: true },
        { value: "#8C33FF", isAvailable: false },
        { value: "#33FF8C", isAvailable: false },
        { value: "#FF3333", isAvailable: true },
        { value: "rgb(255,102,51)", isAvailable: true },
        { value: "rgb(102,255,51)", isAvailable: true },
        { value: "rgb(51,102,255)", isAvailable: false },
        { value: "rgb(255,51,204)", isAvailable: false },
        { value: "rgb(204,255,51)", isAvailable: true },
        { value: "rgb(51,255,204)", isAvailable: true },
        { value: "rgb(153,76,0)", isAvailable: true },
        { value: "rgb(76,0,153)", isAvailable: false },
        { value: "rgb(0,153,76)", isAvailable: false },
        { value: "rgb(153,0,76)", isAvailable: true },
        { value: "crimson", isAvailable: true },
        { value: "coral", isAvailable: true },
        { value: "salmon", isAvailable: false },
        { value: "tomato", isAvailable: false },
        { value: "orangered", isAvailable: true },
        { value: "chocolate", isAvailable: true },
        { value: "peru", isAvailable: true },
        { value: "tan", isAvailable: false },
        { value: "khaki", isAvailable: false },
        { value: "wheat", isAvailable: true },
        { value: "beige", isAvailable: true },
        { value: "ivory", isAvailable: true },
        { value: "lavender", isAvailable: false },
        { value: "plum", isAvailable: false },
        { value: "violet", isAvailable: true },
        { value: "indigo", isAvailable: true },
        { value: "turquoise", isAvailable: true },
        { value: "aqua", isAvailable: false },
        { value: "darkgreen", isAvailable: false },
        { value: "forestgreen", isAvailable: true },
      ];
      return { args, model, items };
    },
    template: `<VcVariantPickerGroup v-model="model" v-bind="args">
      <VcVariantPicker v-for="(item, index) in items" :key="index" type="color" :value="item.value" :is-available="item.isAvailable" />
    </VcVariantPickerGroup>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" truncate max-rows="3" v-model="model">
            <VcVariantPicker v-for="item in items" :key="item.value" type="color" :value="item.value" :is-available="item.isAvailable" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const Tooltips: StoryType = {
  args: {
    multiple: false,
    modelValue: "",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      const items = [
        { type: "color", value: "red", isAvailable: true, tooltip: "Red" },
        { type: "image", value: image1, isAvailable: true, tooltip: "Image 1" },
        { type: "text", value: "XL", isAvailable: false, tooltip: "Extra Large" },
        { type: "color", value: "blue", isAvailable: false, tooltip: "Custom Blue" },
      ];
      return { args, model, items };
    },
    template: `<VcVariantPickerGroup v-model="model" v-bind="args">
      <VcVariantPicker v-for="(item, index) in items" :key="index" :type="item.type" :value="item.value" :is-available="item.isAvailable" :tooltip="item.tooltip" />
    </VcVariantPickerGroup>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup v-model="model">
            <VcVariantPicker v-for="item in items" :key="item.value" :type="item.type" :value="item.value" :is-available="item.isAvailable" :tooltip="item.tooltip" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const MultiColor: StoryType = {
  args: {
    type: "color",
    multiple: false,
    modelValue: "",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      return { args, model };
    },
    template: `<VcVariantPickerGroup v-model="model" v-bind="args">
      <VcVariantPicker :value="['red', 'blue']" is-available tooltip="Red & Blue" />
      <VcVariantPicker :value="['green', 'yellow']" is-available tooltip="Green & Yellow" />
      <VcVariantPicker :value="['orange', 'purple']" tooltip="Orange & Purple" />
      <VcVariantPicker :value="['pink', 'cyan']" is-available tooltip="Pink & Cyan" />
      <VcVariantPicker :value="['red', 'green', 'blue']" is-available tooltip="RGB" />
      <VcVariantPicker :value="['yellow', 'magenta', 'cyan']" tooltip="CMY" />
      <VcVariantPicker :value="['red', 'orange', 'yellow', 'green']" is-available tooltip="Warm Colors" />
      <VcVariantPicker :value="['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A']" is-available tooltip="Custom Mix" />
    </VcVariantPickerGroup>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" v-model="model">
            <VcVariantPicker :value="['red', 'blue']" is-available tooltip="Red & Blue" />
            <VcVariantPicker :value="['green', 'yellow']" is-available tooltip="Green & Yellow" />
            <VcVariantPicker :value="['orange', 'purple']" tooltip="Orange & Purple" />
            <VcVariantPicker :value="['pink', 'cyan']" is-available tooltip="Pink & Cyan" />
            <VcVariantPicker :value="['red', 'green', 'blue']" is-available tooltip="RGB" />
            <VcVariantPicker :value="['yellow', 'magenta', 'cyan']" tooltip="CMY" />
            <VcVariantPicker :value="['red', 'orange', 'yellow', 'green']" is-available tooltip="Warm Colors" />
            <VcVariantPicker :value="['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A']" is-available tooltip="Custom Mix" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const MultiColorShowMore: StoryType = {
  args: {
    type: "color",
    multiple: false,
    truncate: true,
    modelValue: "",
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");
      const items = [
        { value: "red", isAvailable: true, tooltip: "Solid Red" },
        { value: ["red", "blue"], isAvailable: true, tooltip: "Red & Blue" },
        { value: "green", isAvailable: true, tooltip: "Solid Green" },
        { value: ["yellow", "orange"], isAvailable: true, tooltip: "Yellow & Orange" },
        { value: "purple", isAvailable: true, tooltip: "Solid Purple" },
        { value: ["pink", "purple", "blue"], isAvailable: true, tooltip: "Pink, Purple & Blue" },
        { value: "cyan", isAvailable: false, tooltip: "Solid Cyan" },
        { value: ["red", "orange", "yellow", "green"], isAvailable: true, tooltip: "Rainbow" },
        { value: ["black", "white"], isAvailable: true, tooltip: "Black & White" },
        { value: "brown", isAvailable: false, tooltip: "Solid Brown" },
        { value: ["brown", "beige"], isAvailable: true, tooltip: "Brown & Beige" },
        { value: "gray", isAvailable: true, tooltip: "Solid Gray" },
        { value: ["navy", "white", "red"], isAvailable: true, tooltip: "Nautical" },
        { value: "olive", isAvailable: false, tooltip: "Solid Olive" },
        { value: ["gold", "silver"], isAvailable: true, tooltip: "Gold & Silver" },
        { value: "maroon", isAvailable: true, tooltip: "Solid Maroon" },
        { value: ["crimson", "coral", "salmon"], isAvailable: false, tooltip: "Coral Tones" },
        { value: "teal", isAvailable: true, tooltip: "Solid Teal" },
        { value: ["lime", "green", "teal", "cyan"], isAvailable: true, tooltip: "Green Spectrum" },
        { value: "violet", isAvailable: false, tooltip: "Solid Violet" },
        { value: ["#FF6B6B", "#4ECDC4"], isAvailable: true, tooltip: "Custom Duo 1" },
        { value: "#45B7D1", isAvailable: true, tooltip: "Custom Blue" },
        { value: ["#FFA07A", "#98D8C8", "#F7DC6F"], isAvailable: false, tooltip: "Pastel Mix" },
        { value: "indigo", isAvailable: true, tooltip: "Solid Indigo" },
        { value: ["indigo", "violet", "purple", "magenta"], isAvailable: true, tooltip: "Purple Spectrum" },
        { value: "turquoise", isAvailable: false, tooltip: "Solid Turquoise" },
        { value: ["aqua", "turquoise"], isAvailable: true, tooltip: "Aqua Mix" },
        { value: "salmon", isAvailable: true, tooltip: "Solid Salmon" },
        { value: ["salmon", "coral", "peachpuff"], isAvailable: false, tooltip: "Peachy Tones" },
        { value: "khaki", isAvailable: true, tooltip: "Solid Khaki" },
        { value: ["khaki", "tan", "beige", "wheat"], isAvailable: true, tooltip: "Earth Tones" },
        { value: "plum", isAvailable: false, tooltip: "Solid Plum" },
        { value: ["plum", "orchid"], isAvailable: true, tooltip: "Plum & Orchid" },
        { value: "chocolate", isAvailable: true, tooltip: "Solid Chocolate" },
        { value: ["chocolate", "sienna", "peru"], isAvailable: false, tooltip: "Brown Spectrum" },
        { value: "orange", isAvailable: true, tooltip: "Solid Orange" },
        { value: ["orange", "red"], isAvailable: true, tooltip: "Warm Duo" },
        { value: "yellow", isAvailable: false, tooltip: "Solid Yellow" },
        { value: ["blue", "cyan", "teal"], isAvailable: true, tooltip: "Ocean Tones" },
        { value: "magenta", isAvailable: true, tooltip: "Solid Magenta" },
        { value: ["pink", "coral"], isAvailable: false, tooltip: "Pink & Coral" },
        { value: "navy", isAvailable: true, tooltip: "Solid Navy" },
        { value: ["gray", "silver", "white"], isAvailable: true, tooltip: "Silver Spectrum" },
        { value: "lime", isAvailable: false, tooltip: "Solid Lime" },
        { value: ["crimson", "maroon"], isAvailable: true, tooltip: "Deep Reds" },
        { value: "coral", isAvailable: true, tooltip: "Solid Coral" },
        { value: ["yellow", "gold", "orange", "red"], isAvailable: false, tooltip: "Fire Spectrum" },
        { value: "peru", isAvailable: true, tooltip: "Solid Peru" },
        { value: ["lavender", "purple"], isAvailable: true, tooltip: "Lavender & Purple" },
        { value: "sienna", isAvailable: false, tooltip: "Solid Sienna" },
        { value: ["teal", "turquoise", "cyan", "aqua"], isAvailable: true, tooltip: "Aquatic Colors" },
        { value: "tan", isAvailable: true, tooltip: "Solid Tan" },
        { value: ["red", "pink"], isAvailable: false, tooltip: "Red & Pink" },
        { value: "wheat", isAvailable: true, tooltip: "Solid Wheat" },
        { value: ["blue", "indigo", "violet"], isAvailable: true, tooltip: "Blue-Violet Mix" },
        { value: "orchid", isAvailable: false, tooltip: "Solid Orchid" },
        { value: ["green", "lime", "yellow"], isAvailable: true, tooltip: "Spring Colors" },
        { value: "tomato", isAvailable: true, tooltip: "Solid Tomato" },
        { value: ["brown", "chocolate", "sienna", "peru"], isAvailable: false, tooltip: "Chocolate Spectrum" },
        { value: "#E91E63", isAvailable: true, tooltip: "Custom Pink" },
        { value: ["#9C27B0", "#673AB7"], isAvailable: false, tooltip: "Custom Purple Duo" },
        { value: "#00BCD4", isAvailable: true, tooltip: "Custom Cyan" },
        { value: ["#FF5722", "#FF9800", "#FFC107"], isAvailable: true, tooltip: "Custom Orange Mix" },
        { value: "#8BC34A", isAvailable: false, tooltip: "Custom Light Green" },
        { value: ["#3F51B5", "#2196F3", "#03A9F4", "#00BCD4"], isAvailable: true, tooltip: "Custom Blue Gradient" },
      ];
      return { args, model, items };
    },
    template: `<VcVariantPickerGroup v-model="model" v-bind="args">
      <VcVariantPicker v-for="(item, index) in items" :key="index" :value="item.value" :is-available="item.isAvailable" :tooltip="item.tooltip" />
    </VcVariantPickerGroup>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" truncate v-model="model">
            <VcVariantPicker v-for="item in items" :key="item.value" :value="item.value" :is-available="item.isAvailable" :tooltip="item.tooltip" />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const MultiColorSizes: StoryType = {
  args: {
    type: "color",
    multiple: false,
  },
  render: (args) => ({
    setup: () => {
      const modelXXS = ref<string | string[]>("");
      const modelXS = ref<string | string[]>("");
      const modelSM = ref<string | string[]>("");
      const modelMD = ref<string | string[]>("");
      const modelLG = ref<string | string[]>("");
      const items = [
        { value: ["red", "blue"], isAvailable: true, tooltip: "Red & Blue" },
        { value: ["green", "yellow"], isAvailable: true, tooltip: "Green & Yellow" },
        { value: ["orange", "purple"], isAvailable: false, tooltip: "Orange & Purple" },
        { value: ["pink", "cyan"], isAvailable: true, tooltip: "Pink & Cyan" },
        { value: ["red", "green", "blue"], isAvailable: true, tooltip: "RGB" },
        { value: ["yellow", "magenta", "cyan"], isAvailable: false, tooltip: "CMY" },
        { value: ["brown", "beige", "tan"], isAvailable: true, tooltip: "Earth Tones" },
        { value: ["purple", "pink", "magenta", "violet"], isAvailable: false, tooltip: "Purple Mix" },
        { value: ["red", "orange", "yellow", "green"], isAvailable: true, tooltip: "Rainbow" },
        { value: ["#FF6B6B", "#4ECDC4", "#45B7D1", "#FFA07A"], isAvailable: true, tooltip: "Custom Mix" },
      ];
      const sizes = [
        { name: "XXS", model: modelXXS, size: "xxs" },
        { name: "XS", model: modelXS, size: "xs" },
        { name: "SM", model: modelSM, size: "sm" },
        { name: "MD (default)", model: modelMD, size: "md" },
        { name: "LG", model: modelLG, size: "lg" },
      ];
      return { args, modelXXS, modelXS, modelSM, modelMD, modelLG, items, sizes };
    },
    template: `
      <div class="space-y-6">
        <div v-for="sizeGroup in sizes" :key="sizeGroup.name">
          <h3 class="mb-2 text-sm font-bold">Size: {{ sizeGroup.name }}</h3>
          <VcVariantPickerGroup v-model="sizeGroup.model" v-bind="args">
            <VcVariantPicker
              v-for="(item, index) in items"
              :key="index"
              :size="sizeGroup.size"
              :value="item.value"
              :is-available="item.isAvailable"
              :tooltip="item.tooltip"
            />
          </VcVariantPickerGroup>
        </div>
      </div>
    `,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" v-model="model">
            <VcVariantPicker
              v-for="item in items"
              :key="item.value"
              :size="size"
              :value="item.value"
              :is-available="item.isAvailable"
              :tooltip="item.tooltip"
            />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const MultiColorMultiSelect: StoryType = {
  args: {
    type: "color",
    multiple: true,
    modelValue: ["red", "blue", "green"],
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");

      const options = [
        { value: "red", label: "Red" },
        { value: ["red", "blue"], label: "Red & Blue" },
        { value: "green", label: "Green" },
        { value: ["yellow", "orange"], label: "Yellow & Orange" },
        { value: ["red", "green", "blue"], label: "RGB" },
        { value: "purple", label: "Purple" },
        { value: ["pink", "purple", "magenta", "violet"], label: "Purple Mix" },
      ];

      return { args, model, options };
    },
    template: `
      <div class="space-y-4">
        <div>
          <div class="mb-2 text-sm font-bold">Selected: {{ JSON.stringify(model) }}</div>

          <VcVariantPickerGroup v-model="model" v-bind="args">
            <VcVariantPicker
              v-for="(option, index) in options"
              :key="index"
              :value="option.value"
              :is-available="true"
              :tooltip="option.label"
            />
          </VcVariantPickerGroup>
        </div>
      </div>
    `,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" multiple v-model="model">
            <VcVariantPicker
              v-for="option in options"
              :key="option.value"
              :value="option.value"
              :is-available="true"
              :tooltip="option.label"
            />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

export const MultiColorSingleSelect: StoryType = {
  args: {
    type: "color",
    multiple: false,
    size: "sm",
    modelValue: ["red", "blue"],
  },
  render: (args) => ({
    setup: () => {
      const model = ref<string | string[]>(args.modelValue ?? "");

      const options = [
        { value: "red", label: "Red" },
        { value: ["red", "blue"], label: "Red & Blue" },
        { value: "green", label: "Green" },
        { value: ["yellow", "orange"], label: "Yellow & Orange" },
        { value: ["red", "green", "blue"], label: "RGB" },
        { value: "purple", label: "Purple" },
        { value: ["pink", "purple", "magenta", "violet"], label: "Purple Mix" },
      ];

      return { args, model, options };
    },
    template: `
      <div class="space-y-4">
        <div>
          <div class="mb-2 text-sm font-bold">Selected: {{ JSON.stringify(model) }}</div>

          <VcVariantPickerGroup v-model="model" v-bind="args">
            <VcVariantPicker
              v-for="(option, index) in options"
              :key="index"
              :value="option.value"
              :is-available="true"
              :tooltip="option.label"
            />
          </VcVariantPickerGroup>
        </div>
      </div>
    `,
  }),
  parameters: {
    docs: {
      source: {
        code: `
          <VcVariantPickerGroup type="color" size="sm" v-model="model">
            <VcVariantPicker
              v-for="option in options"
              :key="option.value"
              :value="option.value"
              :is-available="true"
              :tooltip="option.label"
            />
          </VcVariantPickerGroup>
        `,
      },
    },
  },
};

const PERIODS = [
  { value: "2w", label: "2 weeks", discount: 15, price: { amount: 56.1, formattedAmount: "$56.10" } },
  { value: "1m", label: "1 month", discount: 12, price: { amount: 58.08, formattedAmount: "$58.08" } },
  { value: "2m", label: "2 months", discount: 10, price: { amount: 59.4, formattedAmount: "$59.40" } },
  { value: "3m", label: "3 months", discount: 5, price: { amount: 62.7, formattedAmount: "$62.70" } },
  { value: "4m", label: "4 months", discount: 4, price: { amount: 63.36, formattedAmount: "$63.36" } },
  { value: "6m", label: "6 months", discount: 3, price: { amount: 64.02, formattedAmount: "$64.02" } },
];

const renderPeriods =
  (template: string, count = 4) =>
  () => ({
    setup: () => ({ model: ref("1m"), periods: PERIODS.slice(0, count) }),
    template: `<div class="p-6">${template}</div>`,
  });

const CARD_COLUMNS_TEMPLATE = `<VcVariantPickerGroup
  v-model="model"
  type="card"
  name="period"
  aria-label="Delivery frequency"
  :columns="2"
  class="w-80"
>
  <VcVariantPicker v-for="period in periods" :key="period.value" :value="period.value" is-available>
    <template #prepend>
      <span class="flex size-8 items-center justify-center rounded-full bg-accent-50">
        <VcIcon name="calendar" />
      </span>
    </template>

    <template #default>{{ period.label }}</template>

    <template #description>
      <VcProductPrice :actual-price="period.price" single-line />
    </template>

    <template #corner>
      <VcBadge color="success" size="xs" rounded nowrap>−{{ period.discount }}%</VcBadge>
    </template>
  </VcVariantPicker>
</VcVariantPickerGroup>`;

export const CardColumns: StoryType = {
  render: renderPeriods(CARD_COLUMNS_TEMPLATE),
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        story:
          "`columns` lays the pickers out in equal columns; cards and text tiles fill their cell, so the cards of a " +
          "row share its height. While a picker has " +
          "`corner` content, the group keeps room for it above the first row and between the pickers. " +
          "To change the count per breakpoint or container size, set `--vc-variant-picker-group-columns` on the " +
          "group in your own rule: while `columns` is set, the token replaces its value.",
      },
      source: {
        code: CARD_COLUMNS_TEMPLATE,
      },
    },
  },
};

const CARD_FULL_WIDTH_TEMPLATE = `<VcVariantPickerGroup
  v-model="model"
  type="card"
  name="period"
  aria-label="Delivery frequency"
  full-width
  class="w-[36rem]"
>
  <VcVariantPicker v-for="period in periods" :key="period.value" :value="period.value" is-available>
    <template #default>{{ period.label }}</template>

    <template #description>
      <VcProductPrice :actual-price="period.price" single-line />
    </template>

    <template #append>
      <VcBadge color="success" rounded nowrap>−{{ period.discount }}%</VcBadge>
    </template>
  </VcVariantPicker>
</VcVariantPickerGroup>`;

export const CardFullWidth: StoryType = {
  render: renderPeriods(CARD_FULL_WIDTH_TEMPLATE, 3),
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        story:
          "`full-width` without `columns`: the cards of a row share its width and height, none narrower than its " +
          "content.",
      },
      source: {
        code: CARD_FULL_WIDTH_TEMPLATE,
      },
    },
  },
};

const CARD_TRUNCATE_TEMPLATE = `<VcVariantPickerGroup
  v-model="model"
  type="card"
  name="period"
  aria-label="Delivery frequency"
  :columns="2"
  truncate
  :max-rows="2"
  class="w-80"
>
  <VcVariantPicker v-for="period in periods" :key="period.value" :value="period.value" is-available>
    <template #default>{{ period.label }}</template>

    <template #description>
      <VcProductPrice :actual-price="period.price" single-line />
    </template>
  </VcVariantPicker>
</VcVariantPickerGroup>`;

export const CardTruncate: StoryType = {
  render: renderPeriods(CARD_TRUNCATE_TEMPLATE, 6),
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        story:
          "`truncate` fits the pickers and the +N button, in the next cell, into `max-rows` rows, in every `columns` " +
          "value. The first picker always stays: in one column with `max-rows` 1 the button takes a second row.",
      },
      source: {
        code: CARD_TRUNCATE_TEMPLATE,
      },
    },
  },
};
