import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { BREAKPOINTS } from "@/ui-kit/constants";
import VcProductImage from "./vc-product-image.vue";
import source from "./vc-product-image.vue?raw";

enableAutoUnmount(afterEach);

const images = [{ url: "/a.png" }, { url: "/b.png" }];

describe("VcProductImage carousel dots", () => {
  it("names the breakpoint the dots hide from", () => {
    const wrapper = shallowMount(VcProductImage, { props: { images, hidePaginationFrom: "lg" } });

    expect(wrapper.classes()).toContain("vc-product-image--hide-pagination-from--lg");
  });

  it("keeps the dots at every width by default", () => {
    const wrapper = shallowMount(VcProductImage, { props: { images } });

    expect(wrapper.classes()).toEqual(["vc-product-image"]);
  });

  it("has a hiding modifier for every breakpoint", () => {
    const list = /@each \$breakpoint in ([^{]+)\{\s*&--hide-pagination-from--/.exec(source)?.[1] ?? "";

    expect(list.split(",").map((name) => name.trim().replace(/"/g, ""))).toEqual(Object.keys(BREAKPOINTS));
  });
});
