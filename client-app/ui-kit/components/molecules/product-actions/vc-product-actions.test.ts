import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import { VcMenuList, VcProductActions } from "@/ui-kit/components/molecules";

function mountIn(role: "menu" | "listbox") {
  return mount(
    defineComponent({
      components: { VcMenuList, VcProductActions },

      template: `
        <VcMenuList role="${role}" aria-label="List">
          <VcProductActions data-test-id="actions" direction="vertical" with-background><i /></VcProductActions>
        </VcMenuList>
      `,
    }),
  ).get('[data-test-id="actions"]');
}

const OWN_CLASSES = ["vc-product-actions", "vc-product-actions--direction--vertical", "vc-product-actions--background"];

describe("VcProductActions", () => {
  it("has its look outside a menu", () => {
    const wrapper = mount(VcProductActions, { props: { direction: "vertical", withBackground: true } });

    expect(wrapper.classes()).toEqual(OWN_CLASSES);
  });

  it("has its look in a listbox", () => {
    expect(mountIn("listbox").classes()).toEqual(OWN_CLASSES);
  });

  it("is a wrapper with no look in a menu", () => {
    const actions = mountIn("menu");

    expect(actions.classes()).toEqual([]);
    expect(actions.find("i").exists()).toBe(true);
  });
});
