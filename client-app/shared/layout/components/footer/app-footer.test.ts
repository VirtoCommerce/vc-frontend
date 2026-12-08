import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import AppFooter from "./app-footer.vue";
import type { ExtendedMenuLinkType } from "@/core/types";

const m = vi.hoisted(() => ({ fetchFooterLinks: vi.fn() }));

vi.mock("@/core/composables", async () => {
  const vue = await import("vue");
  return {
    useNavigations: () => ({ footerLinks: vue.ref<ExtendedMenuLinkType[]>([]), fetchFooterLinks: m.fetchFooterLinks }),
    useWhiteLabeling: () => ({ footerLinks: vue.ref() }),
  };
});
vi.mock("@/shared/layout/composables/useFooterLogo", () => ({ useFooterLogo: () => ({ footerLogoUrl: ref("") }) }));
vi.mock("@/shared/layout/composables/useThemeChrome", () => ({
  useThemeChrome: () => ({
    footerColumns: ref(),
    copyright: ref("© Store"),
    isCreditShown: ref(false),
    siteFooter: ref(),
  }),
}));
vi.mock("@/shared/static-content/sections", () => ({ getPreviewSectionAttrs: () => ({}) }));

enableAutoUnmount(afterEach);

const I18nTStub = defineComponent({
  setup(_props, { slots }) {
    return () => h("span", slots.default?.());
  },
});

function mountFooter(props: { compact?: boolean } = {}) {
  return mount(AppFooter, {
    props,
    global: {
      components: { "i18n-t": I18nTStub },
      stubs: { VcImage: true },
      mocks: { $t: (key: string) => key, $context: { storeName: "Store" } },
    },
  });
}

describe("AppFooter", () => {
  beforeEach(() => {
    m.fetchFooterLinks.mockClear();
  });

  it("renders the full footer: the block without the compact modifier, the top band, and loads the links once", () => {
    const wrapper = mountFooter();
    const root = wrapper.get("footer");

    expect(root.classes()).toContain("app-footer");
    expect(root.classes()).not.toContain("app-footer--compact");
    expect(wrapper.find(".app-footer__top").exists()).toBe(true);
    expect(m.fetchFooterLinks).toHaveBeenCalledTimes(1);
  });

  it("renders the compact footer: the modifier, no top band, no link request, and still the legal line", () => {
    const wrapper = mountFooter({ compact: true });
    const root = wrapper.get("footer");

    expect(root.classes()).toEqual(expect.arrayContaining(["app-footer", "app-footer--compact"]));
    expect(wrapper.find(".app-footer__top").exists()).toBe(false);
    expect(m.fetchFooterLinks).not.toHaveBeenCalled();
    expect(wrapper.get(".app-footer__bottom").text()).toContain("© Store");
  });
});
