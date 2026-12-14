import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import FooterLink from "./footer-link.vue";

enableAutoUnmount(afterEach);

function mountLink(to: string) {
  const page = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: page }],
  });

  return mount(FooterLink, { props: { to, title: "Delivery and returns" }, global: { plugins: [router] } });
}

describe("FooterLink", () => {
  it.each([
    ["an external link", "https://example.com/delivery"],
    ["a route link", "/delivery"],
  ])("puts the block class on its root anchor for %s", (_kind, to) => {
    const wrapper = mountLink(to);

    expect(wrapper.element.tagName).toBe("A");
    expect(wrapper.classes()).toContain("footer-link");
  });

  it.each([
    ["an external link", "https://example.com/delivery"],
    ["a route link", "/delivery"],
  ])("repeats the caption in the title of %s", (_kind, to) => {
    expect(mountLink(to).attributes("title")).toBe("Delivery and returns");
  });
});
