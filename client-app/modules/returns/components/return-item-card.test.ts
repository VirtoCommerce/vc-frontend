import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { createI18n } from "vue-i18n";
import { VcChip, VcItemCard } from "@/ui-kit/components/molecules";
import messages from "../locales/en.json";
import ReturnItemCard from "./return-item-card.vue";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: messages } });

const files = ["photo.jpg", "invoice.pdf"].map((name): IAttachedFile => ({
  name,
  url: `/${name}`,
  size: 1,
  status: "attached",
}));

const item = {
  name: "Drill",
  sku: "SKU-1",
  measureUnit: "pcs",
  quantity: 3,
  approvedQuantity: 0,
  files: [],
};

function mountCard(overrides = {}, decided = false) {
  return mount(ReturnItemCard, {
    props: { item: { ...item, ...overrides }, decided },
    global: {
      plugins: [i18n],
      components: { VcItemCard, VcChip },
      stubs: { VcIcon: true, VcImage: true, VcFile: true },
    },
  });
}

function metaTexts(wrapper: ReturnType<typeof mountCard>) {
  return wrapper
    .getComponent(VcItemCard)
    .props("meta")!
    .filter(({ text }) => text)
    .map(({ text }) => text);
}

describe("ReturnItemCard", () => {
  it("shows the product name as text that wraps, with no tooltip in its place", () => {
    const title = mountCard({ name: "Cordless drill" }).get('[data-test-id="item-card-custom-title"]');

    expect(title.text()).toBe("Cordless drill");
    expect(title.find("[title]").exists()).toBe(false);
  });

  it("shows no approved number and no status until the line is decided", () => {
    const wrapper = mountCard();

    expect(metaTexts(wrapper)).toEqual(["Requested: 3"]);
    expect(wrapper.findComponent(VcChip).exists()).toBe(false);
  });

  it.each([
    ["Approved", 2, "success"],
    ["Rejected", 0, "danger"],
    ["Escalated", 0, "neutral"],
  ])("shows the approved number and the status of a line in state %s", (itemState, approvedQuantity, color) => {
    const wrapper = mountCard({ itemState, approvedQuantity }, true);
    const chip = wrapper.getComponent(VcChip);

    expect(metaTexts(wrapper)).toEqual(["Requested: 3", `Approved: ${approvedQuantity}`]);
    expect(chip.text()).toBe(itemState);
    expect(chip.props()).toMatchObject({ color, nowrap: false });
  });

  it("groups the digits of large quantities", () => {
    const wrapper = mountCard({ itemState: "Approved", quantity: 1500, approvedQuantity: 1200 }, true);

    expect(metaTexts(wrapper)).toEqual(["Requested: 1,500", "Approved: 1,200"]);
  });

  it("shows the comment and the reason for decline", () => {
    const text = mountCard({ reasonComment: "Broken", rejectReason: "Used" }).text();

    expect(text).toContain("Broken");
    expect(text).toContain("Used");
  });

  it("has no notes block for a line without a comment, a reason and files", () => {
    const notes = (overrides = {}) => mountCard(overrides).find('[data-test-id="item-card-content"]').exists();

    expect(notes()).toBe(false);
    expect(notes({ reasonComment: "Broken" })).toBe(true);
    expect(notes({ rejectReason: "Used" })).toBe(true);
    expect(notes({ files })).toBe(true);
  });

  it("asks to download the chosen file", async () => {
    const wrapper = mountCard({ files });

    await wrapper.findAll("vc-file-stub")[1].trigger("download");

    expect(wrapper.emitted("download")).toEqual([[files[1]]]);
  });

  it("shows the photo only when the line has one", () => {
    expect(mountCard().find("vc-image-stub").exists()).toBe(false);
    expect(mountCard({ imageUrl: "/drill.jpg" }).get("vc-image-stub").attributes("src")).toBe("/drill.jpg");
  });
});
