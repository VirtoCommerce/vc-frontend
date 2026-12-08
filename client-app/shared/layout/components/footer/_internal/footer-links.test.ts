import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import FooterLinks from "./footer-links.vue";
import type { ExtendedMenuLinkType } from "@/core/types";
import VcIcon from "@/ui-kit/components/atoms/icon/vc-icon.vue";
import VcWidget from "@/ui-kit/components/organisms/widget/vc-widget.vue";

enableAutoUnmount(afterEach);

const GROUP: ExtendedMenuLinkType = {
  title: "Help",
  children: [
    { title: "Delivery", route: "/delivery" },
    { title: "Returns", route: "/returns" },
  ],
};

function mountGroup(attrs: Record<string, string> = {}) {
  const page = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: page }],
  });

  return mount(FooterLinks, {
    props: { linksBlock: GROUP },
    attrs,
    attachTo: document.body,
    global: { plugins: [router], components: { VcWidget, VcIcon }, stubs: { VcIcon: true, VcShape: true } },
  });
}

describe("FooterLinks", () => {
  // A phone, where the group used to fold into an accordion.
  beforeEach(() => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: /max-width/.test(query),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the group open on a phone: no toggle, no chevron, every link shown", () => {
    const wrapper = mountGroup();

    expect(wrapper.find("button").exists()).toBe(false);
    expect(wrapper.findComponent(VcIcon).exists()).toBe(false);
    expect(wrapper.get(".footer-links__list").isVisible()).toBe(true);
    expect(wrapper.findAll(".footer-link").map((link) => link.text())).toEqual(["Delivery", "Returns"]);
  });

  it("puts the class the footer gives a group on the widget's section", () => {
    const wrapper = mountGroup({ class: "app-footer__group" });

    expect(wrapper.element.tagName).toBe("SECTION");
    expect(wrapper.classes()).toEqual(expect.arrayContaining(["footer-links", "app-footer__group"]));
  });
});
