import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createWrapperFactory } from "@/core/utilities/tests";
import { VcLineItem } from "@/ui-kit/components/molecules";
import AcceptedGifts from "./accepted-gifts.vue";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

const createWrapper = createWrapperFactory(mount, AcceptedGifts, {
  global: {
    components: { VcLineItem },
    stubs: {
      VcWidget: { template: "<div><slot /></div>" },
      VcLineItems: {
        name: "VcLineItems",
        props: { mobileView: String, readonly: Boolean },
        template: "<div><slot name='line-items' /></div>",
      },
      VcLineItem: true,
    },
  },
});

describe("AcceptedGifts", () => {
  it("shows each gift's quantity as text in a compact card", () => {
    const wrapper = createWrapper({ props: { items: [{ id: "gift-1", name: "Mug", quantity: 2 }] as never } });

    expect(wrapper.getComponent({ name: "VcLineItems" }).props()).toMatchObject({
      mobileView: "compact",
      readonly: true,
    });
    expect(wrapper.getComponent({ name: "VcLineItem" }).props("quantity")).toBe(2);
  });
});
