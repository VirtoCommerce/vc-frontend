import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createWrapperFactory } from "@/core/utilities/tests";
import { VcLineItem, VcLineItems } from "@/ui-kit/components/molecules";
import AcceptedGifts from "./accepted-gifts.vue";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

vi.mock("vue-i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("vue-i18n")>()),
  useI18n: () => ({
    t: (key: string, params?: { quantity?: string }) => `${key} ${params?.quantity ?? ""}`,
    n: String,
  }),
}));

const createWrapper = createWrapperFactory(mount, AcceptedGifts, {
  global: {
    mocks: { $t: (key: string) => key },
    components: { VcLineItems, VcLineItem },
    stubs: {
      VcWidget: { template: "<div><slot /></div>" },
      VcAddToCart: true,
      VcImage: true,
      VcProductTitle: true,
    },
  },
});

describe("AcceptedGifts", () => {
  it("shows each gift's quantity as text in a compact card", () => {
    const wrapper = createWrapper({ props: { items: [{ id: "gift-1", name: "Mug", quantity: 2 }] as never } });

    expect(wrapper.get('[data-test-id="line-item-unit-price"]').text()).toBe("ui_kit.labels.quantity_value 2");
  });
});
