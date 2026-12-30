import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrderLinesPreview from "./order-lines-preview.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

enableAutoUnmount(afterEach);

const TableStub = defineComponent({
  name: "VcTable",
  props: { items: { type: Array, default: () => [] }, hideDefaultHeader: Boolean, bordered: Boolean },
  template: "<div><slot /></div>",
});

const ColumnStub = defineComponent({
  name: "VcTableColumn",
  props: { id: { type: String, required: true } },
  template: "<div />",
});

function line(id: string, showPlacedPrice: boolean): OrderLineItemType {
  return {
    id,
    name: `Line ${id}`,
    sku: `SKU-${id}`,
    imageUrl: null,
    quantity: 2,
    showPlacedPrice,
    price: { amount: 10 },
    placedPrice: { amount: 8 },
  } as unknown as OrderLineItemType;
}

function mountPreview(compact = false) {
  return mount(OrderLinesPreview, {
    props: { items: [line("a", true), line("b", false)], compact },
    global: {
      stubs: { VcTable: TableStub, VcTableColumn: ColumnStub },
      mocks: { $t: (key: string) => key, $n: (value: number) => String(value) },
    },
  });
}

describe("OrderLinesPreview", () => {
  it("prices each line as the order details page does", () => {
    const rows = mountPreview().findComponent(TableStub).props("items") as { id: string; price: { amount: number } }[];

    expect(rows.map((row) => [row.id, row.price.amount])).toEqual([
      ["a", 8],
      ["b", 10],
    ]);
  });

  it("shows a framed table with a header and the price column", () => {
    const wrapper = mountPreview();
    const table = wrapper.findComponent(TableStub);

    expect(table.props("hideDefaultHeader")).toBe(false);
    expect(table.props("bordered")).toBe(true);
    expect(wrapper.findAllComponents(ColumnStub).map((column) => column.props("id"))).toEqual([
      "name",
      "price",
      "quantity",
    ]);
  });

  it("drops the header, the frame and the price in the compact quick view", () => {
    const wrapper = mountPreview(true);
    const table = wrapper.findComponent(TableStub);

    expect(table.props("hideDefaultHeader")).toBe(true);
    expect(table.props("bordered")).toBe(false);
    expect(wrapper.findAllComponents(ColumnStub).map((column) => column.props("id"))).toEqual(["name", "quantity"]);
  });

  it.each(["name column", "mobile-item"])("highlights the keyword in the names: %s", (place) => {
    const wrapper = mount(OrderLinesPreview, {
      props: { items: [line("a", true), line("b", false)], keyword: "line" },
      global: {
        stubs: {
          VcTable: {
            props: ["items"],
            template:
              place === "mobile-item"
                ? `<div><slot v-for="item in items" name="mobile-item" :item="item" /></div>`
                : `<div><slot /></div>`,
          },
          VcTableColumn: { template: `<div><slot v-for="item in $parent.items" :item="item" /></div>` },
          VcImage: true,
          VcPriceDisplay: true,
        },
        mocks: { $t: (key: string) => key, $n: (value: number) => String(value) },
      },
    });

    expect(wrapper.findAll("mark").map((mark) => mark.text())).toEqual(["Line", "Line"]);
  });
});
