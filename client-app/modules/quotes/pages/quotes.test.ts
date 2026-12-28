import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { BrowserTargetType } from "@/core/enums";
import { VcItemCard } from "@/ui-kit/components/molecules";
import Quotes from "./quotes.vue";
import type { VueWrapper } from "@vue/test-utils";

const openedWindow = { focus: vi.fn() };

const listState = vi.hoisted(() => ({ empty: false, keyword: "", appliedKeyword: "" }));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({
    push: vi.fn(),
    resolve: ({ name, params }: { name: string; params: Record<string, string> }) => ({
      href: `/${name}/${params.quoteId}`,
    }),
  }),
}));

vi.mock("@/core/composables", () => ({
  usePageHead: vi.fn(),
  useBrowserTarget: () => ({ browserTarget: ref(BrowserTargetType.BLANK) }),
  useRouteQueryParam: () => ref("createdDate:desc"),
}));

vi.mock("@/core/globals", () => ({
  globals: { storeId: "store", userId: "user", currencyCode: "USD", cultureName: "en-US" },
}));

vi.mock("@vue/apollo-composable", () => ({
  useMutation: () => ({ mutate: vi.fn() }),
}));

vi.mock("../useUserQuotes", () => ({
  useUserQuotes: () => ({
    quotes: ref(
      listState.empty
        ? []
        : [
            { id: "quote-1", number: "Q-0001", status: "Draft", createdDate: new Date("2026-01-01") },
            {
              id: "quote-2",
              number: "Q-0002",
              status: "Approved",
              createdDate: new Date("2026-01-02"),
              totals: { grandTotalInclTax: { formattedAmount: "$20.00" } },
            },
          ],
    ),
    fetching: ref(false),
    pages: ref(1),
    page: ref(1),
    keyword: ref(listState.keyword),
    appliedKeyword: ref(listState.appliedKeyword),
    sort: ref({ column: "createdDate", direction: "desc" }),
    fetchQuotes: vi.fn(),
  }),
}));

vi.mock("../components/quote-status.vue", () => ({
  default: defineComponent({ name: "QuoteStatus", setup: () => () => h("span") }),
}));

const VcWidgetStub = defineComponent({
  name: "VcWidget",

  setup(_, { slots }) {
    return () => h("div", slots["default-container"]?.());
  },
});

const VcTableStub = defineComponent({
  name: "VcTable",
  props: { items: { type: Array, default: () => [] } },

  setup(props, { slots }) {
    return () =>
      h("table", [
        h("tbody", slots["desktop-body"]?.()),
        h(
          "div",
          { "data-test-id": "mobile" },
          props.items.map((item) => slots["mobile-item"]?.({ item })),
        ),
      ]);
  },
});

function createComponent() {
  return mount(Quotes, {
    global: {
      mocks: { $t: (key: string) => key, $d: String },
      components: { VcItemCard },
      stubs: {
        VcWidget: VcWidgetStub,
        VcTable: VcTableStub,
        VcTypography: true,
        VcButton: true,
        VcInput: true,
        VcEmptyView: true,
      },
    },
  });
}

function secondRow(wrapper: VueWrapper) {
  return wrapper.findAll("tbody tr")[1];
}

async function pressKey(wrapper: VueWrapper, key: string): Promise<KeyboardEvent> {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

  secondRow(wrapper).element.dispatchEvent(event);
  await nextTick();

  return event;
}

describe("Quotes", () => {
  beforeEach(() => {
    openedWindow.focus.mockClear();
    vi.stubGlobal(
      "open",
      vi.fn(() => openedWindow),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens a quote when its row is clicked", async () => {
    const wrapper = createComponent();

    await secondRow(wrapper).trigger("click");

    expect(window.open).toHaveBeenCalledTimes(1);
    expect(window.open).toHaveBeenCalledWith("/ViewQuote/quote-2", "_blank");
  });

  it.each([
    ["Enter", "Enter"],
    ["Space", " "],
  ])("opens a quote exactly once when %s is pressed on its focused row", async (_label, key) => {
    const wrapper = createComponent();

    await pressKey(wrapper, key);

    expect(window.open).toHaveBeenCalledTimes(1);
    expect(window.open).toHaveBeenCalledWith("/ViewQuote/quote-2", "_blank");
  });

  it.each([
    ["Enter", "Enter"],
    ["Space", " "],
  ])("stops the browser acting on %s itself", async (_label, key) => {
    const event = await pressKey(createComponent(), key);

    expect(event.defaultPrevented).toBe(true);
  });

  it("exposes every row to keyboard users", () => {
    const rows = createComponent().findAll("tbody tr");

    expect(rows).toHaveLength(2);

    for (const row of rows) {
      expect(row.attributes("tabindex")).toBe("0");
    }
  });
});

describe("Quotes on phones", () => {
  it("links each card to its quote, a draft to the edit page", () => {
    const links = createComponent().get('[data-test-id="mobile"]').findAll("a");

    expect(links.map((link) => [link.text(), link.attributes("href"), link.attributes("target")])).toEqual([
      ["Q-0001", "/EditQuote/quote-1", "_blank"],
      ["Q-0002", "/ViewQuote/quote-2", "_blank"],
    ]);
  });

  it("shows the date, the total and the status on the card", () => {
    const card = createComponent().findAllComponents(VcItemCard)[1];

    expect(card.props("description")).toBe(String(new Date("2026-01-02")));
    expect(card.props("value")).toBe("$20.00");
    expect(card.findComponent({ name: "QuoteStatus" }).attributes()).toMatchObject({
      status: "Approved",
      size: "sm",
      truncate: "false",
      nowrap: "false",
    });
  });
});

describe("Quotes empty state", () => {
  afterEach(() => {
    Object.assign(listState, { empty: false, keyword: "", appliedKeyword: "" });
  });

  it.each([
    ["a keyword typed but not searched", "xyz", "", "empty", "quotes.empty_states.no_data.title"],
    ["a search, then another keyword typed", "xyz", "abc", "search", "quotes.empty_states.no_results.title"],
  ])("follows the applied keyword after %s", (_case, keyword, appliedKeyword, variant, text) => {
    Object.assign(listState, { empty: true, keyword, appliedKeyword });

    const emptyView = createComponent().get("vc-empty-view-stub");

    expect(emptyView.attributes("variant")).toBe(variant);
    expect(emptyView.attributes("text")).toBe(text);
  });
});
