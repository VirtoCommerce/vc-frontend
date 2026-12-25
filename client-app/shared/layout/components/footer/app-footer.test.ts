import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import AppFooter from "./app-footer.vue";
import type { ExtendedMenuLinkType } from "@/core/types";

const fetchFooterLinks = vi.fn();
const themeColumns = ref<ExtendedMenuLinkType[]>();
const whiteLabelingLinks = ref<ExtendedMenuLinkType[]>();
const navigationLinks = ref<ExtendedMenuLinkType[]>([]);

vi.mock("@/core/composables", () => ({
  useNavigations: () => ({ footerLinks: navigationLinks, fetchFooterLinks }),
  useWhiteLabeling: () => ({ footerLinks: whiteLabelingLinks }),
}));
vi.mock("@/shared/layout/components/app-logo/app-logo.vue", async () => {
  const vue = await import("vue");
  return {
    default: vue.defineComponent({ name: "AppLogo", setup: () => () => vue.h("span", { class: "app-logo" }) }),
  };
});
vi.mock("@/shared/layout/composables/useThemeChrome", () => ({
  useThemeChrome: () => ({
    footerColumns: themeColumns,
    copyright: ref("© Store"),
    isCreditShown: ref(false),
    siteFooter: ref(),
  }),
}));
vi.mock("@/shared/static-content/sections", () => ({ getPreviewSectionAttrs: () => ({}) }));
vi.mock("./_internal/footer-links.vue", async () => {
  const vue = await import("vue");
  return {
    default: vue.defineComponent({
      name: "FooterLinks",
      props: { linksBlock: { type: Object, required: true } },
      setup: (props) => () => vue.h("section", (props.linksBlock as ExtendedMenuLinkType).title),
    }),
  };
});

enableAutoUnmount(afterEach);

const I18nTStub = defineComponent({
  setup(_props, { slots }) {
    return () => h("span", slots.default?.());
  },
});

const GROUPS: ExtendedMenuLinkType[] = [
  { id: "help", title: "Help" },
  { id: "company", title: "Company" },
  { id: "legal", title: "Legal" },
];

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
    fetchFooterLinks.mockClear();
    themeColumns.value = undefined;
    whiteLabelingLinks.value = undefined;
    navigationLinks.value = [];
  });

  it("renders the full footer: the block without the compact modifier, the top band, and loads the links once", () => {
    const wrapper = mountFooter();
    const root = wrapper.get("footer");

    expect(root.classes()).toContain("app-footer");
    expect(root.classes()).not.toContain("app-footer--compact");
    expect(wrapper.find(".app-footer__top").exists()).toBe(true);
    expect(fetchFooterLinks).toHaveBeenCalledTimes(1);
  });

  it("sizes the store logo in the top band's brand with its logo class", () => {
    expect(mountFooter().get(".app-footer__top .app-footer__brand .app-logo").classes()).toContain("app-footer__logo");
  });

  it("names the footer landmark in the visitor's language", () => {
    expect(mountFooter().get("footer").attributes("aria-label")).toBe("shared.layout.footer.aria_label");
  });

  it("renders the compact footer: the modifier, no top band, no link request, and still the legal line", () => {
    const wrapper = mountFooter({ compact: true });
    const root = wrapper.get("footer");

    expect(root.classes()).toEqual(expect.arrayContaining(["app-footer", "app-footer--compact"]));
    expect(wrapper.find(".app-footer__top").exists()).toBe(false);
    expect(fetchFooterLinks).not.toHaveBeenCalled();
    expect(wrapper.get(".app-footer__bottom").text()).toContain("© Store");
  });

  it.each([
    ["the theme's columns", themeColumns],
    ["the white-labeling links", whiteLabelingLinks],
    ["the footer-links menu", navigationLinks],
  ])("places every group from %s as a footer group", (_source, source) => {
    source.value = GROUPS;

    const groups = mountFooter().findAll(".app-footer__links > section");

    expect(groups.map((group) => group.text())).toEqual(["Help", "Company", "Legal"]);
    groups.forEach((group) => expect(group.classes()).toContain("app-footer__group"));
  });
});
