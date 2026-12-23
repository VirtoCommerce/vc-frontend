import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createI18n } from "@/i18n";
import { uiKit } from "@/ui-kit";
import enMessages from "../../../../locales/en.json";
import PurchasedBeforeBadge from "./purchased-before-badge.vue";

enableAutoUnmount(afterEach);

describe("PurchasedBeforeBadge", () => {
  function iconLabel(props: InstanceType<typeof PurchasedBeforeBadge>["$props"]) {
    const i18n = createI18n("en", "USD");
    i18n.global.setLocaleMessage("en", enMessages);

    return shallowMount(PurchasedBeforeBadge, {
      props,
      global: { plugins: [i18n, uiKit], renderStubDefaultSlot: true },
    })
      .getComponent({ name: "VcIcon" })
      .props("label");
  }

  it("names the icon to a screen reader when it stands alone", () => {
    expect(iconLabel({})).toBe("Purchased before");
  });

  it("leaves the icon unnamed beside the text", () => {
    expect(iconLabel({ showText: true })).toBeUndefined();
  });
});
