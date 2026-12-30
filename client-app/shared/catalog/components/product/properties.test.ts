import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import Properties from "./properties.vue";
import type { Product } from "@/core/api/graphql/types";
import VcWidget from "@/ui-kit/components/organisms/widget/vc-widget.vue";

vi.mock("@/shared/catalog", () => ({ ProductTitledBlock: { template: "<div><slot /></div>" } }));

vi.mock("@/core/utilities", () => ({
  getPropertiesGroupedByName: (properties: unknown) => properties,
  getGroupedAndSortedProperties: (properties: unknown[]) =>
    properties.map((property, index) => ({ group: { name: `Group ${index}` }, properties: [property] })),
}));

const product = {
  properties: ["a", "b", "c"].map((name) => ({ id: name, name, label: name, value: name })),
} as unknown as Product;

function render() {
  return mount(Properties, {
    props: { product, model: {} },
    global: {
      components: { VcWidget },
      mocks: { $t: (key: string) => key },
      stubs: { VcButton: true, VcIcon: true, VcCollapsibleContent: { template: "<div><slot /></div>" } },
    },
  });
}

function collapsed(wrapper: ReturnType<typeof render>) {
  return wrapper.findAllComponents(VcWidget).map((widget) => widget.props("collapsed"));
}

enableAutoUnmount(afterEach);

describe("product properties block", () => {
  it("opens every group while printing and restores the screen's state after", async () => {
    const wrapper = render();
    await nextTick();
    expect(collapsed(wrapper)).toEqual([false, true, true]);

    window.dispatchEvent(new Event("beforeprint"));
    await nextTick();
    expect(collapsed(wrapper)).toEqual([false, false, false]);

    window.dispatchEvent(new Event("afterprint"));
    await nextTick();
    expect(collapsed(wrapper)).toEqual([false, true, true]);
  });
});
