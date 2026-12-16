import { escapeRegExp } from "lodash-es";
import { computed, ref } from "vue";
import { VcSelect } from "..";
import type { Meta, StoryObj } from "@storybook/vue3-vite";

const SIZES = ["xs", "sm", "md", "auto"];
const ITEM_SIZES = ["xs", "sm", "md", "lg"];

// The scroll box is VcScrollbar's `tabindex="-1"` region around the listbox, and the arrow keys reach
// every option; axe exempts only a scroll box that is the combobox popup itself.
const OVERFLOWING_LIST_A11Y = { options: { rules: { "scrollable-region-focusable": { enabled: false } } } };

const ITEMS = ["Albania", "Belgium", "China", "India"];
const OBJECT_ITEMS = [
  { id: 1, name: "Albania" },
  { id: 2, name: "Belgium" },
  { id: 3, name: "China" },
  { id: 4, name: "India" },
];

// Generic SFCs with several type parameters break `Meta<typeof Component>` inference,
// so the args are described explicitly — same approach as vc-table.stories.ts.
interface IVcSelectStoryArgs {
  items: unknown[];
  modelValue?: unknown;
  label?: string;
  ariaLabel?: string;
  placeholder?: string;
  message?: string;
  size?: "xs" | "sm" | "md" | "auto";
  itemSize?: "xs" | "sm" | "md" | "lg";
  textField?: string;
  valueField?: string;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  error?: boolean;
  autocomplete?: boolean;
  multiple?: boolean;
  withSelectAll?: boolean;
  total?: number;
  selectedCount?: number;
  loading?: boolean;
  hasNextPage?: boolean;
  serverFilter?: boolean;
  answeredQuery?: string;
  clearable?: boolean;
  showEmptyDetails?: boolean;
  singleLineMessage?: boolean;
}

const meta: Meta<IVcSelectStoryArgs> = {
  title: "Components/Molecules/VcSelect",
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: VcSelect as any,
  argTypes: {
    size: {
      control: "radio",
      options: SIZES,
      type: { name: "string", required: false },
      table: {
        type: {
          summary: SIZES.join(" | "),
        },
      },
    },
    itemSize: {
      control: "radio",
      options: ITEM_SIZES,
      type: { name: "string", required: false },
      table: {
        type: {
          summary: ITEM_SIZES.join(" | "),
        },
      },
    },
    modelValue: {
      table: { type: { summary: "V | T[] — one value (value-field, or the item); with multiple, the items" } },
    },
  },
  args: {
    readonly: false,
    disabled: false,
    required: false,
    error: false,
    showEmptyDetails: false,
    size: "md",
  },
  parameters: {
    docs: {
      description: {
        component:
          "Picks one value, or several with `multiple`, from `items`. Bind `v-model`, name the fields of object " +
          "items with `text-field` / `value-field`, and give it a `label` or an `aria-label`. It is a combobox " +
          "(WAI-ARIA APG): focus stays on the trigger and the active option is announced through " +
          "`aria-activedescendant`. Down / Up open the list on the first / last option, then move through it; " +
          "Home / End jump to the ends. Enter or Space opens a closed list on its selection and picks the active " +
          "option. In a typable field (`autocomplete` without a `#selected` / `#placeholder` slot) Home / End " +
          "move the caret, Space types and a closed list leaves Enter to the form. Tab moves to Select all when " +
          "the row is shown and enabled; otherwise it moves on (to Clear when it is shown, with the list still open), and the " +
          "list closes once focus leaves the select. Escape closes only the list.",
      },
    },
    a11y: {
      config: {
        rules: [
          { id: "label", enabled: true },
          { id: "autocomplete-valid", enabled: true },
          { id: "target-size", enabled: false },
        ],
      },
      options: {
        rules: {
          // aria-controls references the listbox <ul> which always exists in the DOM
          // (VcPopover renders content eagerly with display:none when closed).
          // When the dropdown is open, aria-controls is set and the listbox is visible.
          // When closed, aria-controls is removed (set to undefined).
          // axe marks this "Inconclusive" because it cannot dynamically verify the
          // referenced ID at scan time — this is a false positive.
          // Using options.rules (axe.run() API) instead of config.rules (axe.configure())
          // to properly suppress "incomplete" results.
          "aria-valid-attr-value": { enabled: false },
        },
      },
    },
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: '<VcSelect v-bind="args" v-model="args.modelValue" class="mb-32" />',
  }),
};

export default meta;
type StoryType = StoryObj<typeof meta>;

// =============================================================================
// Group 1: Basics
// =============================================================================

export const Basic: StoryType = {
  args: {
    items: ITEMS,
    label: "Country",
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" label="Country" />
        `,
      },
    },
  },
};

export const Common: StoryType = {
  args: {
    items: ITEMS,
    label: "Label",
    placeholder: "Placeholder",
    message: "Hint message",
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message="Hint message"
/>
        `,
      },
    },
  },
};

export const WithoutLabel: StoryType = {
  args: {
    items: ITEMS,
    placeholder: "Select a country",
    ariaLabel: "Country",
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  placeholder="Select a country"
  aria-label="Country"
/>
        `,
      },
    },
  },
};

// =============================================================================
// Group 2: States
// =============================================================================

export const Required: StoryType = {
  args: {
    ...Common.args,
    required: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message="Hint message"
  required
/>
        `,
      },
    },
  },
};

export const Readonly: StoryType = {
  args: {
    ...Common.args,
    readonly: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message="Hint message"
  readonly
/>
        `,
      },
    },
  },
};

export const Disabled: StoryType = {
  args: {
    ...Common.args,
    disabled: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message="Hint message"
  disabled
/>
        `,
      },
    },
  },
};

export const ErrorState: StoryType = {
  args: {
    ...Common.args,
    message: "Error message",
    required: true,
    error: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message="Error message"
  required
  error
/>
        `,
      },
    },
  },
};

// =============================================================================
// Group 3: Single-select features
// =============================================================================

export const Clearable: StoryType = {
  args: {
    ...Common.args,
    clearable: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message="Hint message"
  clearable
/>
        `,
      },
    },
  },
};

export const ClearableRequired: StoryType = {
  args: {
    ...Common.args,
    clearable: true,
    required: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message="Hint message"
  clearable
  required
/>
        `,
      },
    },
  },
};

export const Autocomplete: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Search item",
    required: true,
    autocomplete: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Search item"
  message="Hint message"
  required
  autocomplete
/>
        `,
      },
    },
  },
};

export const AutocompleteClearable: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Search item",
    autocomplete: true,
    clearable: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Search item"
  message="Hint message"
  autocomplete
  clearable
/>
        `,
      },
    },
  },
};

export const AutocompleteError: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Search item",
    autocomplete: true,
    message: "Error message",
    error: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Search item"
  message="Error message"
  autocomplete
  error
/>
        `,
      },
    },
  },
};

export const AutocompleteNoResults: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Search item",
    autocomplete: true,
    items: [],
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="[]"
  label="Label"
  placeholder="Search item"
  message="Hint message"
  autocomplete
/>
        `,
      },
    },
  },
};

// =============================================================================
// Group 4: Multiple select
// =============================================================================

export const MultipleSelect: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Select multiple items",
    required: true,
    modelValue: [],
    multiple: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Select multiple items"
  message="Hint message"
  required
  multiple
/>
        `,
      },
    },
  },
};

export const MultipleSelectClearable: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Select multiple items",
    multiple: true,
    modelValue: [],
    clearable: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Select multiple items"
  message="Hint message"
  multiple
  clearable
/>
        `,
      },
    },
  },
};

export const MultipleSelectError: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Select multiple items",
    multiple: true,
    modelValue: [],
    message: "Error message",
    error: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Select multiple items"
  message="Error message"
  multiple
  error
/>
        `,
      },
    },
  },
};

export const MultipleSelectAutocomplete: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Select multiple items",
    required: true,
    modelValue: [],
    multiple: true,
    autocomplete: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Select multiple items"
  message="Hint message"
  required
  multiple
  autocomplete
/>
        `,
      },
    },
  },
};

export const MultipleSelectAutocompleteClearable: StoryType = {
  args: {
    ...Common.args,
    placeholder: "Select multiple items",
    required: true,
    modelValue: [],
    multiple: true,
    autocomplete: true,
    clearable: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Select multiple items"
  message="Hint message"
  required
  multiple
  autocomplete
  clearable
/>
        `,
      },
    },
  },
};

export const SelectAll: StoryType = {
  args: {
    items: ITEMS,
    label: "Label",
    placeholder: "Select multiple items",
    multiple: true,
    withSelectAll: true,
    modelValue: [],
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect v-model="selected" :items="items" multiple with-select-all label="Label" />
        `,
      },
      description: {
        story:
          "`with-select-all` adds a row above the options with a real checkbox, so partial selection " +
          'can report `aria-checked="mixed"`. The counter shows the selection against the whole ' +
          "set — pass `total` when the list is paged and `items` holds one page. With a filter " +
          "active, Select all applies to the filtered subset and leaves the rest of the selection alone.",
      },
    },
  },
};

export const SelectAllWithTotal: StoryType = {
  args: {
    label: "Buyer name",
    placeholder: "Select buyers",
    multiple: true,
    withSelectAll: true,
  },
  render: (args) => ({
    setup: () => {
      const TOTAL = 30;
      const allBuyers = Array.from({ length: TOTAL }, (_, index) => `Buyer ${index + 1}`);
      const items = ref(allBuyers.slice(0, 6));
      const selected = ref<string[]>([]);

      // The select can only add what is loaded; the rest of the set is the consumer's to add. With a
      // query the row acted on the loaded matches only; the rest of the selection stays.
      function onSelectAll({ action, query }: VcSelectSelectAllPayloadType) {
        if (!query) {
          selected.value = action === "select-all" ? [...allBuyers] : [];
        }
      }

      return { args, items, selected, total: TOTAL, onSelectAll };
    },
    template: `
      <div class="mb-32">
        <VcSelect
          v-bind="args"
          v-model="selected"
          :items="items"
          :total="total"
          :selected-count="selected.length"
          @select-all="onSelectAll"
        />

        <div class="mt-2 text-sm text-neutral-600">{{ items.length }} of {{ total }} loaded, {{ selected.length }} selected</div>
      </div>
    `,
  }),
  parameters: {
    a11y: OVERFLOWING_LIST_A11Y,
    docs: {
      description: {
        story:
          "A paged list holds one page, so `total` carries the size of the whole set for the counter, " +
          'and Select all can only add the options that are loaded. `@select-all` with `action: "select-all"` ' +
          "is the consumer's cue to select the rest of the set — every buyer, as the server lists them — and " +
          '`action: "deselect-all"` the cue to clear it. With a `query` the row acted on the matching options ' +
          "only: leave the rest of the selection alone, or, with `server-filter`, add or clear the " +
          "query's matches. Bind `selected-count` too: with it a mixed row selects even when every loaded " +
          "option is already selected, so the consumer adds the rest. Without it the row cannot tell a " +
          "fully selected page from the whole selection, shows it checked and clears it on a press.",
      },
      source: {
        code: `
<script setup lang="ts">
const { items, total, allBuyers } = useBuyers();
const selected = ref<string[]>([]);

function onSelectAll({ action, query }: VcSelectSelectAllPayloadType) {
  if (!query) {
    selected.value = action === "select-all" ? [...allBuyers.value] : [];
  }
}
</script>

<template>
  <VcSelect
    v-model="selected"
    :items="items"
    :total="total"
    :selected-count="selected.length"
    multiple
    with-select-all
    @select-all="onSelectAll"
  />
</template>
        `,
      },
    },
  },
};

export const Loading: StoryType = {
  args: { items: [], label: "Country", loading: true },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect v-model="selected" :items="items" :loading="loading" label="Country" />
        `,
      },
      description: {
        story: "With nothing loaded yet a spinner takes the place of the empty row.",
      },
    },
  },
};

export const InfiniteScroll: StoryType = {
  args: {
    items: [],
    label: "Buyer name",
    placeholder: "Select buyers",
    multiple: true,
  },
  render: (args) => ({
    setup: () => {
      const TOTAL_PAGES = 4;
      const items = ref(["Buyer 1", "Buyer 2"]);
      const page = ref(1);
      const loading = ref(false);

      async function loadNextPage() {
        loading.value = true;
        await new Promise((resolve) => setTimeout(resolve, 600));

        const start = items.value.length;
        items.value.push(...Array.from({ length: 6 }, (_, index) => `Buyer ${start + index + 1}`));
        page.value++;
        loading.value = false;
      }

      return {
        args,
        items,
        loading,
        page,
        totalPages: TOTAL_PAGES,
        hasNextPage: computed(() => page.value < TOTAL_PAGES),
        loadNextPage,
      };
    },
    template: `
      <div class="mb-32">
        <VcSelect
          v-bind="args"
          v-model="args.modelValue"
          :items="items"
          :loading="loading"
          :has-next-page="hasNextPage"
          @load-more="loadNextPage"
        />

        <div class="mt-2 text-sm text-neutral-600">{{ items.length }} loaded, page {{ page }}/{{ totalPages }}</div>
      </div>
    `,
  }),
  parameters: {
    a11y: OVERFLOWING_LIST_A11Y,
    docs: {
      source: {
        code: `
<script setup lang="ts">
const { items, loading, hasNextPage, loadNextPage } = useBuyers();
const selected = ref<string[]>([]);
</script>

<template>
  <VcSelect
    v-model="selected"
    :items="items"
    :loading="loading"
    :has-next-page="hasNextPage"
    multiple
    @load-more="loadNextPage"
  />
</template>
        `,
      },
      description: {
        story:
          "`items` stays consumer-owned: open the list and it asks for the next page the moment it " +
          "comes to rest at its bottom — which a two-option first page does immediately, with " +
          "nothing to scroll. Bind `loading` too: it holds a second request back while a page is on " +
          "its way, and the page that lands is what asks for the next one. To search a paged list, see " +
          "Server Filter: a local filter would only search the pages that happen to be loaded.",
      },
    },
  },
};

export const ServerFilter: StoryType = {
  args: {
    items: [],
    label: "Buyer name",
    placeholder: "Type to search buyers",
    multiple: true,
  },
  render: (args) => ({
    setup: () => {
      const ALL = Array.from({ length: 40 }, (_, index) => `Buyer ${index + 1}`);
      const PAGE_SIZE = 8;
      const items = ref<string[]>([]);
      const matchCount = ref(0);
      const loading = ref(false);
      const answeredQuery = ref("");
      let query = "";
      let latestRequest = 0;

      // A newer request supersedes an older one: only the latest answers, and echoes its query.
      async function fetchPage(append: boolean) {
        const request = ++latestRequest;
        const requested = query;
        loading.value = true;
        await new Promise((resolve) => setTimeout(resolve, 600));

        if (request !== latestRequest) {
          return;
        }

        const pattern = new RegExp(escapeRegExp(requested), "i");
        const matches = ALL.filter((buyer) => pattern.test(buyer));
        const start = append ? items.value.length : 0;
        const page = matches.slice(start, start + PAGE_SIZE);

        items.value = append ? [...items.value, ...page] : page;
        matchCount.value = matches.length;
        answeredQuery.value = requested;
        loading.value = false;
      }

      function search(value: string) {
        query = value;
        void fetchPage(false);
      }

      void fetchPage(false);

      return {
        args,
        items,
        loading,
        answeredQuery,
        matchCount,
        hasNextPage: computed(() => items.value.length < matchCount.value),
        loadNextPage: () => fetchPage(true),
        search,
      };
    },
    template: `
      <div class="mb-32">
        <VcSelect
          v-bind="args"
          v-model="args.modelValue"
          :items="items"
          :loading="loading"
          :has-next-page="hasNextPage"
          :answered-query="answeredQuery"
          autocomplete
          server-filter
          @load-more="loadNextPage"
          @search="search"
        />

        <div class="mt-2 text-sm text-neutral-600">{{ items.length }} of {{ matchCount }} matches loaded</div>
      </div>
    `,
  }),
  parameters: {
    a11y: OVERFLOWING_LIST_A11Y,
    docs: {
      source: {
        code: `
<script setup lang="ts">
const { items, loading, answeredQuery, hasNextPage, loadNextPage, search } = useBuyers();
const selected = ref<string[]>([]);
</script>

<template>
  <VcSelect
    v-model="selected"
    :items="items"
    :loading="loading"
    :has-next-page="hasNextPage"
    :answered-query="answeredQuery"
    multiple
    autocomplete
    server-filter
    @load-more="loadNextPage"
    @search="search"
  />
</template>
        `,
      },
      description: {
        story:
          "`server-filter` turns the local filter off: answer the typed text from `@search` (debounced " +
          "300ms) with the first page of its matches, and page on through `@load-more` as before. " +
          "Filtering only the loaded page instead would report no results for anything below the fold. " +
          "Echo the query the `items` answer in `answered-query`: until it matches the typed one, Select " +
          "all and paging wait and no result count is announced. `loading` shows the spinner, hides the " +
          "no-results row and holds `load-more` back; it does not say which query the `items` answer. A " +
          "query typed while an older one is still loading supersedes it: drop the older answer.",
      },
    },
  },
};

export const ServerFilterSelectAll: StoryType = {
  args: {
    items: [],
    label: "Buyer name",
    placeholder: "Type to search buyers",
    multiple: true,
  },
  render: (args) => ({
    setup: () => {
      type BuyerType = { id: number; name: string };

      const ALL: BuyerType[] = Array.from({ length: 40 }, (_, index) => ({
        id: index + 1,
        name: `Buyer ${index + 1}`,
      }));
      const PAGE_SIZE = 8;
      const items = ref<BuyerType[]>([]);
      const selected = ref<BuyerType[]>([]);
      const matchCount = ref(0);
      const loading = ref(false);
      const answeredQuery = ref("");
      let query = "";
      let latestRequest = 0;

      function matchesOf(value: string) {
        const pattern = new RegExp(escapeRegExp(value), "i");
        return ALL.filter((buyer) => pattern.test(buyer.name)).map((buyer) => ({ ...buyer }));
      }

      async function fetchPage(append: boolean) {
        const request = ++latestRequest;
        const requested = query;
        loading.value = true;
        await new Promise((resolve) => setTimeout(resolve, 600));

        if (request !== latestRequest) {
          return;
        }

        const matches = matchesOf(requested);
        const start = append ? items.value.length : 0;
        const page = matches.slice(start, start + PAGE_SIZE);

        items.value = append ? [...items.value, ...page] : page;
        matchCount.value = matches.length;
        answeredQuery.value = requested;
        loading.value = false;
      }

      function search(value: string) {
        query = value;
        void fetchPage(false);
      }

      // The row acted on the loaded matches; the consumer completes it over every match of the query.
      function onSelectAll({ action, query: value }: VcSelectSelectAllPayloadType) {
        const matches = matchesOf(value);
        const matchIds = new Set(matches.map((buyer) => buyer.id));
        const rest = selected.value.filter((buyer) => !matchIds.has(buyer.id));
        selected.value = action === "select-all" ? [...rest, ...matches] : rest;
      }

      void fetchPage(false);

      return {
        args,
        items,
        selected,
        loading,
        answeredQuery,
        matchCount,
        selectedMatchCount: computed(() => {
          const selectedIds = new Set(selected.value.map((buyer) => buyer.id));
          return matchesOf(answeredQuery.value).filter((buyer) => selectedIds.has(buyer.id)).length;
        }),
        hasNextPage: computed(() => items.value.length < matchCount.value),
        loadNextPage: () => fetchPage(true),
        search,
        onSelectAll,
      };
    },
    template: `
      <div class="mb-32">
        <VcSelect
          v-bind="args"
          v-model="selected"
          :items="items"
          :loading="loading"
          :has-next-page="hasNextPage"
          :answered-query="answeredQuery"
          :total="matchCount"
          :selected-count="selectedMatchCount"
          text-field="name"
          value-field="id"
          autocomplete
          server-filter
          with-select-all
          @load-more="loadNextPage"
          @search="search"
          @select-all="onSelectAll"
        />

        <div class="mt-2 text-sm text-neutral-600">
          {{ items.length }} of {{ matchCount }} matches loaded, {{ selected.length }} selected
        </div>
      </div>
    `,
  }),
  parameters: {
    a11y: OVERFLOWING_LIST_A11Y,
    docs: {
      source: {
        code: `
<script setup lang="ts">
type BuyerType = { id: number; name: string };

const { items, loading, answeredQuery, matchCount, hasNextPage, loadNextPage, search, matchesOf } = useBuyers();
const selected = ref<BuyerType[]>([]);
const selectedMatchCount = computed(() => {
  const selectedIds = new Set(selected.value.map((buyer) => buyer.id));
  return matchesOf(answeredQuery.value).filter((buyer) => selectedIds.has(buyer.id)).length;
});

function onSelectAll({ action, query }: VcSelectSelectAllPayloadType) {
  const matches = matchesOf(query);
  const matchIds = new Set(matches.map((buyer) => buyer.id));
  const rest = selected.value.filter((buyer) => !matchIds.has(buyer.id));
  selected.value = action === "select-all" ? [...rest, ...matches] : rest;
}
</script>

<template>
  <VcSelect
    v-model="selected"
    :items="items"
    :loading="loading"
    :has-next-page="hasNextPage"
    :answered-query="answeredQuery"
    :total="matchCount"
    :selected-count="selectedMatchCount"
    text-field="name"
    value-field="id"
    multiple
    autocomplete
    server-filter
    with-select-all
    @load-more="loadNextPage"
    @search="search"
    @select-all="onSelectAll"
  />
</template>
        `,
      },
      description: {
        story:
          "Server Filter with Select all. Under `server-filter`, `total` counts the matches of the query " +
          "the `items` answer and `selected-count` the selected ones among them, the ones not loaded " +
          "included. The row can add only the loaded matches, so `@select-all` carries the `query` it acted on: add " +
          'every match of it on `action: "select-all"` and clear them on `action: "deselect-all"`, leaving ' +
          "the rest of the selection alone. Compare object items by `value-field`, not by reference: every answer " +
          "can carry new objects. The row waits until `answered-query` echoes the typed query.",
      },
    },
  },
};

// =============================================================================
// Group 5: Object items
// =============================================================================

export const ObjectItems: StoryType = {
  args: {
    items: OBJECT_ITEMS,
    label: "Country",
    textField: "name",
    valueField: "id",
    placeholder: "Select a country",
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="objectItems"
  label="Country"
  text-field="name"
  value-field="id"
  placeholder="Select a country"
/>
        `,
      },
    },
  },
};

// =============================================================================
// Group 6: Visual variants
// =============================================================================

export const SizeVariants: StoryType = {
  // Each select sets its own size and label.
  argTypes: { size: { control: false }, label: { control: false } },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<div class="flex flex-col gap-4 mb-32">
    <VcSelect v-bind="args" v-model="args.modelValue" size="xs" label="Extra Small (xs)" />
    <VcSelect v-bind="args" v-model="args.modelValue" size="sm" label="Small (sm)" />
    <VcSelect v-bind="args" v-model="args.modelValue" size="md" label="Medium (md)" />
  </div>`,
  }),
  args: {
    items: ITEMS,
    placeholder: "Select a country",
  },
  parameters: {
    docs: {
      source: {
        code: `
<div class="flex flex-col gap-4">
  <VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" size="xs" label="Extra Small (xs)" placeholder="Select a country" />
  <VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" size="sm" label="Small (sm)" placeholder="Select a country" />
  <VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" size="md" label="Medium (md)" placeholder="Select a country" />
</div>
        `,
      },
    },
  },
};

export const ItemSizeVariants: StoryType = {
  // Each select sets its own item size and label.
  argTypes: { itemSize: { control: false }, label: { control: false } },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<div class="flex flex-col gap-4 mb-32">
    <VcSelect v-bind="args" v-model="args.modelValue" item-size="xs" label="Item size: xs" />
    <VcSelect v-bind="args" v-model="args.modelValue" item-size="sm" label="Item size: sm" />
    <VcSelect v-bind="args" v-model="args.modelValue" item-size="md" label="Item size: md" />
    <VcSelect v-bind="args" v-model="args.modelValue" item-size="lg" label="Item size: lg" />
  </div>`,
  }),
  args: {
    items: ITEMS,
    placeholder: "Select a country",
  },
  parameters: {
    docs: {
      source: {
        code: `
<div class="flex flex-col gap-4">
  <VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" item-size="xs" label="Item size: xs" placeholder="Select a country" />
  <VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" item-size="sm" label="Item size: sm" placeholder="Select a country" />
  <VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" item-size="md" label="Item size: md" placeholder="Select a country" />
  <VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" item-size="lg" label="Item size: lg" placeholder="Select a country" />
</div>
        `,
      },
    },
  },
};

// =============================================================================
// Group 7: Advanced
// =============================================================================

export const ShowEmptyDetails: StoryType = {
  args: {
    ...Common.args,
    showEmptyDetails: true,
    message: "",
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message=""
  show-empty-details
/>
        `,
      },
    },
  },
};

export const ReadonlyAutocomplete: StoryType = {
  args: {
    ...Common.args,
    readonly: true,
    autocomplete: true,
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect
  v-model="selected"
  :items="['Albania', 'Belgium', 'China', 'India']"
  label="Label"
  placeholder="Placeholder"
  message="Hint message"
  readonly
  autocomplete
/>
        `,
      },
    },
  },
};

export const EmptyItems: StoryType = {
  args: {
    items: [],
    label: "Country",
    placeholder: "No options available",
  },
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect v-model="selected" :items="[]" label="Country" placeholder="No options available" />
        `,
      },
    },
  },
};

export const EmptySlot: StoryType = {
  args: {
    items: ITEMS,
    label: "Country",
    placeholder: "Type a country",
    autocomplete: true,
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcSelect v-bind="args" v-model="args.modelValue" class="mb-32">
    <template #empty>No country matches. Check the spelling.</template>
  </VcSelect>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect v-model="selected" :items="countries" label="Country" placeholder="Type a country" autocomplete>
  <template #empty>No country matches. Check the spelling.</template>
</VcSelect>
        `,
      },
      description: {
        story: "`#empty` replaces the text of the no-options and no-results row. Type a name that is not listed.",
      },
    },
  },
};

export const CustomClearable: StoryType = {
  args: {
    items: ITEMS,
    modelValue: "Belgium",
    clearable: true,
    ariaLabel: "Select an item",
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcSelect v-bind="args" v-model="args.modelValue" class="mb-32">
    <template #placeholder>
      <div class="flex items-center gap-3 p-3 text-sm">
        <div class="w-8 h-8 rounded-full bg-neutral-200"></div>
        Select an item
      </div>
    </template>

    <template #selected="{ item }">
      <div class="flex items-center gap-3 p-3 text-sm">
        <div class="flex items-center justify-center w-8 h-8 rounded-full text-additional-50 bg-danger">{{ item[0] }}</div>

        {{ item }}
      </div>
    </template>
  </VcSelect>`,
  }),
  parameters: {
    docs: {
      source: {
        code: `
<VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" clearable aria-label="Select an item">
  <template #placeholder>
    <div class="flex items-center gap-3 p-3 text-sm">
      <div class="w-8 h-8 rounded-full bg-neutral-200"></div>
      Select an item
    </div>
  </template>

  <template #selected="{ item }">
    <div class="flex items-center gap-3 p-3 text-sm">
      <div class="flex items-center justify-center w-8 h-8 rounded-full text-additional-50 bg-danger">{{ item[0] }}</div>
      {{ item }}
    </div>
  </template>
</VcSelect>
        `,
      },
      description: {
        story:
          "The configuration that decides the trigger's DOM: the clear control is a `VcButton`, " +
          "and a button may not nest inside another, so the trigger is a real `<button>` sibling " +
          "that stretches over the whole box with a pseudo-element. Clicking the chevron or the " +
          "empty space opens the list; clicking the cross clears without opening it.",
      },
    },
  },
};

export const Custom: StoryType = {
  args: {
    items: ITEMS,
    ariaLabel: "Select an item",
  },
  render: (args) => ({
    setup: () => ({ args }),
    template: `<VcSelect v-bind="args" v-model="args.modelValue" class="mb-32">
    <template #placeholder>
      <div class="flex items-center gap-3 p-3 text-sm">
        <div class="w-8 h-8 rounded-full bg-neutral-200"></div>
        Select an item
      </div>
    </template>

    <template #selected="{ item }">
      <div class="flex items-center gap-3 p-3 text-sm">
        <div class="flex items-center justify-center w-8 h-8 rounded-full text-additional-50 bg-danger">{{ item[0] }}</div>

        {{ item }}
      </div>
    </template>

    <template #item="{ item }">
      <div class="flex items-center justify-center w-8 h-8 rounded-full text-additional-50 bg-info">{{ item[0] }}</div>

      {{ item }}
    </template>
  </VcSelect>`,
  }),
  parameters: {
    a11y: OVERFLOWING_LIST_A11Y,
    docs: {
      source: {
        code: `
<VcSelect v-model="selected" :items="['Albania', 'Belgium', 'China', 'India']" aria-label="Select an item">
  <template #placeholder>
    <div class="flex items-center gap-3 p-3 text-sm">
      <div class="w-8 h-8 rounded-full bg-neutral-200"></div>
      Select an item
    </div>
  </template>

  <template #selected="{ item }">
    <div class="flex items-center gap-3 p-3 text-sm">
      <div class="flex items-center justify-center w-8 h-8 rounded-full text-additional-50 bg-danger">{{ item[0] }}</div>
      {{ item }}
    </div>
  </template>

  <template #item="{ item }">
    <div class="flex items-center justify-center w-8 h-8 rounded-full text-additional-50 bg-info">{{ item[0] }}</div>
    {{ item }}
  </template>
</VcSelect>
        `,
      },
    },
  },
};
