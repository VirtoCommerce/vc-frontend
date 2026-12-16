import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { computed, defineComponent, nextTick, ref } from "vue";
import DefaultMenu from "./default-menu.vue";
import ExtensionPoint from "@/shared/common/components/extension-point.vue";

type EntryType = { use?: () => Record<string, unknown> };

const h = vi.hoisted((): { entries: Record<string, Record<string, EntryType>> } => ({ entries: {} }));

vi.mock("@/shared/common/composables/extensionRegistry/useExtensionRegistry", () => ({
  useExtensionRegistry: () => ({
    getComponent: () => null,
    getContribution: (category: string, name: string) => h.entries[category]?.[name]?.use,
    getProps: () => undefined,
    isRegistered: () => false,
    passesCondition: () => true,
  }),
}));

const MobileMenuLinkStub = defineComponent({
  name: "MobileMenuLink",

  props: {
    link: { type: Object, required: true },
    count: { type: Number, default: undefined },
    size: { type: String, default: undefined },
  },

  template: `<a :data-size="size">{{ link.title }}:{{ count }}</a>`,
});

function mountMenu() {
  return mount(DefaultMenu, {
    props: { items: [{ id: "my-customers", title: "my customers", route: "/company/my-customers" }] },
    global: {
      components: { ExtensionPoint },
      stubs: { MobileMenuLink: MobileMenuLinkStub },
    },
  });
}

describe("DefaultMenu", () => {
  it("passes a contributed count to the native link", () => {
    h.entries = { mobileMenu: { "my-customers": { use: () => ({ count: 5 }) } } };

    expect(mountMenu().text()).toContain("my customers:5");
  });

  it("unwraps a reactive count", () => {
    h.entries = { mobileMenu: { "my-customers": { use: () => ({ count: computed(() => 12) }) } } };

    expect(mountMenu().text()).toContain("my customers:12");
  });

  it("repaints when the contributed count settles after mount", async () => {
    const count = ref(0);
    h.entries = { mobileMenu: { "my-customers": { use: () => ({ count: computed(() => count.value) }) } } };

    const wrapper = mountMenu();
    expect(wrapper.text()).toContain("my customers:0");

    count.value = 3;
    await nextTick();

    expect(wrapper.text()).toContain("my customers:3");
  });

  it("renders no count when the entry carries none", () => {
    h.entries = {};

    // `toContain("my customers:")` passed with a count too - "my customers:3" contains it - so the
    // assertion could not fail. The absence has to be asserted as an absence.
    const text = mountMenu().text();
    expect(text).toContain("my customers:");
    expect(text).not.toMatch(/my customers:\S/);
  });

  // A drilled-in child is the medium row, the link's default; the outline's rows are the large ones.
  it("leaves its rows in the link's default size", () => {
    h.entries = {};

    expect(mountMenu().get("a").attributes()).not.toHaveProperty("data-size");
  });
});
