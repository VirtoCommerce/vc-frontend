import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import LinkDefault from "./link-default.vue";

const MobileMenuLink = defineComponent({
  name: "MobileMenuLink",
  props: { link: { type: Object, required: true }, size: { type: String, default: undefined } },
  template: `<a :data-size="size">{{ link.title }}</a>`,
});

enableAutoUnmount(afterEach);

describe("LinkDefault", () => {
  it("is a row of the menu's outline: the large size", () => {
    const wrapper = mount(LinkDefault, {
      props: { item: { id: "quotes", title: "Quotes", route: "/quotes" } },
      global: { stubs: { MobileMenuLink } },
    });

    expect(wrapper.get("a").attributes("data-size")).toBe("lg");
  });
});
