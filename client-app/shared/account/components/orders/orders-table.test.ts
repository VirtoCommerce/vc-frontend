import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { createI18n } from "vue-i18n";
import OrdersTable from "./orders-table.vue";
import type { OrderScopeType } from "../../types";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

function columnIds(orderScope: OrderScopeType) {
  return mount(OrdersTable, {
    props: { orders: [], loading: false, page: 1, pages: 1, orderScope },
    global: {
      plugins: [i18n],
      stubs: {
        VcTable: { template: "<div><slot /></div>" },
        VcTableColumn: { props: ["id"], template: "<i>{{ id }}</i>" },
      },
    },
  })
    .findAll("i")
    .map((column) => column.text());
}

describe("OrdersTable", () => {
  it("has the PO column in my orders and the buyer column in all orders", () => {
    const rest = ["invoice", "createdDate", "status", "total"];

    expect(columnIds("private")).toEqual(["number", "purchaseOrder", ...rest]);
    expect(columnIds("organization")).toEqual(["number", "buyerName", ...rest]);
  });
});
