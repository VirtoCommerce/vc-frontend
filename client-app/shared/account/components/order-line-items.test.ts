import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createWrapperFactory } from "@/core/utilities/tests";
import OrderLineItems from "./order-line-items.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

const createWrapper = createWrapperFactory(mount, OrderLineItems, {
  global: {
    stubs: {
      VcLineItems: {
        name: "VcLineItems",
        props: { items: Array, mobileView: String, readonly: Boolean },
        template: "<div />",
      },
    },
  },
});

describe("OrderLineItems", () => {
  it("shows each line's quantity as text in a compact card", () => {
    const items = [{ id: "line-1", name: "Bolt", quantity: 3 } as OrderLineItemType];
    const list = createWrapper({ props: { items } }).getComponent({ name: "VcLineItems" });

    expect(list.props()).toMatchObject({ mobileView: "compact", readonly: true, items: [{ quantity: 3 }] });
  });
});
