import { mount } from "@vue/test-utils";
import { expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import CouponItem from "./coupon-item.vue";

const mocks = vi.hoisted(() => ({ copy: vi.fn() }));

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useClipboard: () => ({ copy: mocks.copy, isSupported: { value: true } }),
}));

vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ success: vi.fn() }) }));

it("shows and copies the same upper-case code", async () => {
  const wrapper = mount(CouponItem, {
    props: { coupon: { id: "coupon-1", couponCode: "winter20" } },
    global: {
      plugins: [createI18n({ legacy: false, locale: "en", missingWarn: false, fallbackWarn: false })],
      stubs: { VcWidget: { template: "<div><slot name='default-container' /></div>" } },
    },
  });
  const button = wrapper.get("button");

  expect(button.text()).toContain("WINTER20");

  await button.trigger("click");

  expect(mocks.copy).toHaveBeenCalledWith("WINTER20");
});
