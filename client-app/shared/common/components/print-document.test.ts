import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";
import { PropertyValueTypes } from "@/core/api/graphql/types";
import PrintDocument from "./print-document.vue";
import type { MoneyType, Property } from "@/core/api/graphql/types";
import type { PreparedLineItemType } from "@/core/types";

const usePrintPageFooterMock = vi.hoisted(() => vi.fn());
const useHeadMock = vi.hoisted(() => vi.fn());

vi.mock("@unhead/vue", () => ({ useHead: useHeadMock }));
vi.mock("@/core/composables", () => ({
  PRINT_DOCUMENT_ATTRIBUTE: "data-print-document",
  usePrintPageFooter: usePrintPageFooterMock,
  useBrandProfile: () => ({
    storeName: computed(() => "Acme Supply"),
    contactPhone: computed(() => undefined),
  }),
  useWhiteLabeling: () => ({ logoUrl: computed(() => undefined) }),
}));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, string>) => (params ? key + " " + JSON.stringify(params) : key),
    d: () => "Dec 21, 2026",
  }),
}));

function money(amount: number): MoneyType {
  return { amount, formattedAmount: "$" + amount } as MoneyType;
}

function item(id: string, overrides: Partial<PreparedLineItemType> = {}): PreparedLineItemType {
  return { id, name: "Item " + id, quantity: 2, actualPrice: money(10), extendedPrice: money(20), ...overrides };
}

function mountDocument(props: Partial<InstanceType<typeof PrintDocument>["$props"]> = {}) {
  return mount(PrintDocument, {
    props: {
      title: "Order confirmation",
      number: "CO-1",
      groups: [{ id: "main", items: [item("a"), item("b")] }],
      totals: [],
      ...props,
    },
    global: {
      mocks: { $t: (key: string) => key, $n: (value: number) => String(value) },
      stubs: {
        VcImage: true,
        VcTypography: { template: "<div><slot /></div>" },
        VcPriceDisplay: { props: ["value"], template: "<span>{{ value.formattedAmount }}</span>" },
      },
    },
  });
}

describe("PrintDocument", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("numbers the items across groups and prints the quantity as text", () => {
    const wrapper = mountDocument({
      groups: [
        { id: "a", title: "Vendor: A", items: [item("1")] },
        { id: "empty", title: "Gifts", items: [] },
        { id: "b", title: "Vendor: B", items: [item("2", { quantity: 5 })] },
      ],
    });

    const indexes = wrapper.findAll("[data-test-id=print-document-item-index-label]").map((cell) => cell.text());
    expect(indexes).toEqual(["1", "2"]);
    expect(wrapper.findAll("[data-test-id=print-document-group-title-label]").map((cell) => cell.text())).toEqual([
      "Vendor: A",
      "Vendor: B",
    ]);
    expect(wrapper.findAll("[data-test-id=print-document-item-quantity-label]").map((cell) => cell.text())).toEqual([
      "2",
      "5",
    ]);
  });

  it("leaves out fields and parties that have no data", () => {
    const wrapper = mountDocument({
      fields: [
        { label: "Order no.", value: "CO-1" },
        { label: "Purchase order", value: "" },
      ],
    });

    expect(wrapper.findAll("[data-test-id=print-document-field-label]").map((label) => label.text())).toEqual([
      "Order no.",
    ]);
    expect(wrapper.find("[data-test-id=print-document-parties-section]").exists()).toBe(false);
  });

  it("prints the list price and the list amount only for a discounted item", () => {
    const wrapper = mountDocument({
      groups: [
        {
          id: "main",
          items: [
            item("a", { listPrice: money(12), listTotal: money(24) }),
            item("b", { listPrice: money(10), listTotal: money(20) }),
          ],
        },
      ],
    });

    const texts = (name: string) => wrapper.findAll(`[data-test-id=${name}]`).map((price) => price.text());
    expect(texts("print-document-list-price-label")).toEqual(["$12"]);
    expect(texts("print-document-list-total-label")).toEqual(["$24"]);
  });

  it("prints no list price for an item without an actual price", () => {
    const wrapper = mountDocument({
      groups: [{ id: "main", items: [item("a", { listPrice: money(12), actualPrice: undefined })] }],
    });

    expect(wrapper.find("[data-test-id=print-document-list-price-label]").exists()).toBe(false);
  });

  it("prints property values as they come, already formatted for display", () => {
    const properties = [
      { name: "ready", label: "Ready", value: "21.12.2026", propertyValueType: PropertyValueTypes.DateTime },
      { name: "certified", label: "Certified", value: "No", propertyValueType: PropertyValueTypes.Boolean },
    ] as Property[];
    const wrapper = mountDocument({ groups: [{ id: "main", items: [item("a", { properties })] }] });

    expect(wrapper.text()).toContain('{"label":"Ready","value":"21.12.2026"}');
    expect(wrapper.text()).toContain('{"label":"Certified","value":"No"}');
  });

  it("marks the grand total and prints a pending amount as text", () => {
    const wrapper = mountDocument({
      totals: [
        { id: "shipping", label: "Shipping", text: "Calculated at checkout" },
        { id: "total", label: "Total (USD)", value: money(20), grand: true },
      ],
    });

    const rows = wrapper.findAll("[data-test-id=print-document-total-section]");
    expect(rows[0].text()).toContain("Calculated at checkout");
    expect(rows[1].classes()).toContain("print-document__total--grand");
  });

  it("prints a deducted total with a minus sign", () => {
    const wrapper = mountDocument({
      totals: [{ id: "discount", label: "Discount", value: money(5), deducted: true }],
    });

    expect(wrapper.find("[data-test-id=print-document-total-section]").text()).toContain("\u2212$5");
  });

  it("puts the store, the document and the print date in the sheet's footer", () => {
    mountDocument();

    const footerText = usePrintPageFooterMock.mock.calls.at(-1)?.[0] as { value: string };
    expect(footerText.value).toBe(
      'Acme Supply · shared.print_document.document {"title":"Order confirmation","number":"CO-1"} · shared.print_document.printed {"date":"Dec 21, 2026"}',
    );
    expect(useHeadMock).toHaveBeenCalledWith({ htmlAttrs: { "data-print-document": "" } });
  });
});
