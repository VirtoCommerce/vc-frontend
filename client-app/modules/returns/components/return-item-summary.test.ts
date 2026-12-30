import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { createI18n } from "vue-i18n";
import messages from "../locales/en.json";
import ReturnItemSummary from "./return-item-summary.vue";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: messages } });

const files = ["photo.jpg", "invoice.pdf"].map((name): IAttachedFile => ({
  name,
  url: `/${name}`,
  size: 1,
  status: "attached",
}));

describe("ReturnItemSummary", () => {
  it("shows the comment and the reason for decline, and asks to download the chosen file", async () => {
    const wrapper = mount(ReturnItemSummary, {
      props: { item: { name: "Drill", reasonComment: "Broken", rejectReason: "Used", files } },
      global: { plugins: [i18n], stubs: { VcFile: true } },
    });

    expect(wrapper.text()).toContain("Broken");
    expect(wrapper.text()).toContain("Used");

    await wrapper.findAll("vc-file-stub")[1].trigger("download");

    expect(wrapper.emitted("download")).toEqual([[files[1]]]);
  });
});
