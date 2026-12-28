import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import OrderHighlightedLine from "./order-highlighted-line.vue";

const ITEM = { name: "Galvanized hexagonal steel bolt", sku: "SB-1" };
const SEPARATOR = "pages.account.orders.quick_list.details_separator";

function mountLine(keyword?: string, clipped = false) {
  return mount(OrderHighlightedLine, {
    props: { item: ITEM, keyword, clipped },
    global: { mocks: { $t: (key: string) => key } },
  });
}

function matches(wrapper: ReturnType<typeof mountLine>) {
  return wrapper.findAll("mark").map((mark) => mark.text());
}

describe("OrderHighlightedLine", () => {
  it("highlights the match in the name and keeps the whole name", () => {
    const wrapper = mountLine("bolt");

    expect(wrapper.text()).toBe(ITEM.name);
    expect(matches(wrapper)).toEqual(["bolt"]);
  });

  it("shortens the beginning of the name only where the line is clipped", () => {
    const wrapper = mountLine("bolt", true);

    expect(wrapper.text()).toMatch(/^….*bolt$/);
    expect(matches(wrapper)).toEqual(["bolt"]);
  });

  it("puts the SKU before the name when the keyword is found only there", () => {
    const wrapper = mountLine("SB-1");

    expect(wrapper.text()).toBe(`SB-1${SEPARATOR}${ITEM.name}`);
    expect(matches(wrapper)).toEqual(["SB-1"]);
  });

  it("keeps the whole SKU where the line is clipped", () => {
    const sku = "ASSA-ABLOY-4500-SS-RH-626";
    const wrapper = mount(OrderHighlightedLine, {
      props: { item: { ...ITEM, sku }, keyword: "626", clipped: true },
      global: { mocks: { $t: (key: string) => key } },
    });

    expect(wrapper.text()).toBe(`${sku}${SEPARATOR}${ITEM.name}`);
    expect(matches(wrapper)).toEqual(["626"]);
  });

  it("shows the plain name without a keyword", () => {
    const wrapper = mountLine();

    expect(wrapper.text()).toBe(ITEM.name);
    expect(matches(wrapper)).toEqual([]);
  });
});
