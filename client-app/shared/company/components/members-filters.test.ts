import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { createI18n } from "vue-i18n";
import MembersFilters from "./members-filters.vue";
import type { FacetItemType } from "@/core/types";

const mocks = await vi.hoisted(async () => {
  const { defineComponent: define, h, ref } = await import("vue");

  return {
    isMobile: ref(false),
    smaller: vi.fn(),
    FacetItem: define({
      props: { modelValue: { type: Object, required: true } },
      emits: ["update:modelValue"],
      setup: () => () => h("div"),
    }),
  };
});

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: mocks.smaller }),
}));
vi.mock("@/shared/common", () => ({ FacetItem: mocks.FacetItem }));

const ButtonStub = defineComponent({
  props: { disabled: Boolean, icon: [Boolean, String], variant: String },
  emits: { click: () => true },
  template: "<button @click=\"$emit('click')\"><slot /><slot name='append' /></button>",
});
const BadgeStub = defineComponent({
  props: { color: String, variant: String },
  template: "<span><slot /></span>",
});
const HeaderStub = defineComponent({ emits: { close: () => true }, template: "<div><slot /></div>" });
const FooterStub = defineComponent({ template: "<div><slot /></div>" });
const SidebarStub = defineComponent({
  props: { isVisible: Boolean },
  emits: { hide: () => true },
  template: "<div><template v-if='isVisible'><slot /><slot name='footer' /></template></div>",
});

const facets: FacetItemType[] = [
  { label: "Role", paramName: "roleId", type: "terms", values: [{ label: "Buyer", value: "buyer", selected: false }] },
  { label: "Status", paramName: "status", type: "terms", values: [{ label: "New", value: "new", selected: false }] },
];

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: { en: { common: { buttons: { filters: "Filters" } } } },
  missingWarn: false,
  fallbackWarn: false,
});

function mountFilters(props: Partial<InstanceType<typeof MembersFilters>["$props"]> = {}) {
  const wrapper = mount(MembersFilters, {
    attachTo: document.body,
    props: { facets, open: true, appliedCount: 1, dirty: true, loading: false, ...props },
    global: {
      plugins: [i18n],
      stubs: {
        VcButton: ButtonStub,
        VcBadge: BadgeStub,
        VcIcon: true,
        VcDialog: { template: "<div><slot /></div>" },
        VcDialogHeader: HeaderStub,
        VcDialogContent: { template: "<div><slot /></div>" },
        VcDialogFooter: FooterStub,
        VcPopupSidebar: SidebarStub,
      },
    },
  });
  const sidebar = () => wrapper.findComponent(SidebarStub);
  const footerButtons = () =>
    (mocks.isMobile.value ? sidebar() : wrapper.findComponent(FooterStub)).findAllComponents(ButtonStub);

  return {
    wrapper,
    sidebar,
    dropdownHeader: () => wrapper.findComponent(HeaderStub),
    trigger: () => wrapper.findComponent(ButtonStub),
    badge: () => wrapper.findComponent(BadgeStub),
    reset: () => footerButtons()[0],
    cancel: () => footerButtons()[1],
    apply: () => footerButtons()[2],
  };
}

function press(element: Element) {
  element.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.isMobile.value = false;
  mocks.smaller.mockReset().mockReturnValue(mocks.isMobile);
});

describe.each([
  ["desktop", false],
  ["mobile", true],
])("MembersFilters: %s", (_, isMobile) => {
  beforeEach(() => {
    mocks.isMobile.value = isMobile;
  });

  it.each([
    [false, true],
    [true, false],
  ])("toggles its own panel with the trigger: open %s asks for %s", async (open, expected) => {
    const { wrapper, trigger, sidebar, dropdownHeader } = mountFilters({ open });

    expect(dropdownHeader().exists()).toBe(open && !isMobile);
    expect(sidebar().props("isVisible")).toBe(open && isMobile);
    await trigger().trigger("click");
    expect(wrapper.emitted("update:open")).toEqual([[expected]]);
    expect(wrapper.emitted("cancel")).toBeUndefined();
  });

  it("tells on the trigger whether the panel is open", async () => {
    const { wrapper, trigger } = mountFilters({ open: false });
    expect(trigger().attributes("aria-expanded")).toBe("false");

    await wrapper.setProps({ open: true });
    expect(trigger().attributes("aria-expanded")).toBe("true");
  });

  it("closes and asks to drop the selection with the panel's close button", () => {
    const { wrapper, sidebar, dropdownHeader } = mountFilters();

    if (isMobile) {
      sidebar().vm.$emit("hide");
    } else {
      dropdownHeader().vm.$emit("close");
    }

    expect(wrapper.emitted("update:open")).toEqual([[false]]);
    expect(wrapper.emitted("cancel")).toHaveLength(1);
    expect(wrapper.emitted("apply")).toBeUndefined();
    expect(wrapper.emitted("reset")).toBeUndefined();
  });

  it("closes and asks to drop the selection with cancel", async () => {
    const { wrapper, cancel } = mountFilters();

    await cancel().trigger("click");

    expect(wrapper.emitted("update:open")).toEqual([[false]]);
    expect(wrapper.emitted("cancel")).toHaveLength(1);
    expect(wrapper.emitted("apply")).toBeUndefined();
    expect(wrapper.emitted("reset")).toBeUndefined();
  });

  it.each([
    ["apply", "reset"],
    ["reset", "apply"],
  ] as const)("emits %s and closes, without cancel", async (action, other) => {
    const filters = mountFilters();

    await filters[action]().trigger("click");

    expect(filters.wrapper.emitted(action)).toHaveLength(1);
    expect(filters.wrapper.emitted("update:open")).toEqual([[false]]);
    expect(filters.wrapper.emitted("cancel")).toBeUndefined();
    expect(filters.wrapper.emitted(other)).toBeUndefined();
  });

  it.each([
    { appliedCount: 0, dirty: false, disabled: [true, true, true] },
    { appliedCount: 1, dirty: false, disabled: [false, false, true] },
    { appliedCount: 0, dirty: true, disabled: [false, false, false] },
  ])("with $appliedCount applied and dirty $dirty disables reset, cancel, apply: $disabled", (row) => {
    const { reset, cancel, apply } = mountFilters({ appliedCount: row.appliedCount, dirty: row.dirty });

    expect([reset(), cancel(), apply()].map((button) => button.props("disabled"))).toEqual(row.disabled);
  });

  it("replaces only the changed facet", () => {
    const { wrapper } = mountFilters();
    const changed = { ...facets[1], values: [{ ...facets[1].values[0], selected: true }] };

    wrapper.findAllComponents(mocks.FacetItem)[1].vm.$emit("update:modelValue", changed);

    expect(wrapper.emitted("update:facets")).toEqual([[[facets[0], changed]]]);
  });

  it("counts the applied facets on the trigger, and disables it while loading", async () => {
    const { wrapper, trigger, badge } = mountFilters({ appliedCount: 2, open: false });

    expect(badge().text()).toBe("2");
    expect(badge().props("color")).toBe("primary");
    expect(trigger().props("disabled")).toBe(false);

    await wrapper.setProps({ loading: true });
    expect(badge().props("color")).toBe("neutral");
    expect(trigger().props("disabled")).toBe(true);

    await wrapper.setProps({ appliedCount: 0 });
    expect(badge().exists()).toBe(false);
  });
});

describe("MembersFilters: outside click", () => {
  it("closes on a click outside without asking to drop the selection", () => {
    const { wrapper } = mountFilters();

    press(document.body);

    expect(wrapper.emitted("update:open")).toEqual([[false]]);
    expect(wrapper.emitted("cancel")).toBeUndefined();
    expect(wrapper.emitted("update:facets")).toBeUndefined();
  });

  it("does not take a press on the trigger for a click outside", () => {
    const { wrapper, trigger } = mountFilters();

    press(trigger().element);

    expect(wrapper.emitted("update:open")).toEqual([[false]]);
  });

  it("stays open on a click inside", () => {
    const { wrapper, dropdownHeader } = mountFilters();

    press(dropdownHeader().element);

    expect(wrapper.emitted("update:open")).toBeUndefined();
  });
});

describe("MembersFilters: width", () => {
  it("switches below lg", () => {
    mountFilters();

    expect(mocks.smaller).toHaveBeenCalledExactlyOnceWith("lg");
  });

  it("swaps the panel and keeps the focused trigger when the width crosses lg, both ways", async () => {
    const { wrapper, trigger, sidebar, dropdownHeader } = mountFilters();
    const element = trigger().element as HTMLElement;
    element.focus();

    mocks.isMobile.value = true;
    await wrapper.vm.$nextTick();
    expect(dropdownHeader().exists()).toBe(false);
    expect(sidebar().props("isVisible")).toBe(true);
    expect(trigger().element).toBe(element);
    expect(document.activeElement).toBe(element);

    mocks.isMobile.value = false;
    await wrapper.vm.$nextTick();
    expect(dropdownHeader().exists()).toBe(true);
    expect(sidebar().props("isVisible")).toBe(false);
    expect(document.activeElement).toBe(element);
    expect(wrapper.emitted()).not.toHaveProperty("update:open");
    expect(wrapper.emitted()).not.toHaveProperty("cancel");
  });

  it("has a text trigger on desktop, named by its content", () => {
    const { trigger, badge } = mountFilters({ appliedCount: 2, open: false });

    expect(trigger().props()).toMatchObject({ icon: false, variant: "outline" });
    expect(trigger().text()).toContain("Filters");
    expect(trigger().attributes("aria-label")).toBeUndefined();
    expect(badge().props("variant")).toBe("solid");
  });

  it("has an icon-only trigger on mobile, named with the applied count", async () => {
    mocks.isMobile.value = true;
    const { wrapper, trigger, badge } = mountFilters({ appliedCount: 2, open: false });

    expect(trigger().props()).toMatchObject({ icon: true, variant: "solid" });
    expect(trigger().text()).not.toContain("Filters");
    expect(trigger().attributes("aria-label")).toBe("Filters 2");
    expect(badge().props("variant")).toBe("outline");

    await wrapper.setProps({ appliedCount: 0 });
    expect(trigger().attributes("aria-label")).toBe("Filters");
  });
});
