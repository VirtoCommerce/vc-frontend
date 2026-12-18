import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import VcProductImage from "./vc-product-image.vue";

enableAutoUnmount(afterEach);

const images = [{ url: "/a.png" }, { url: "/b.png" }];

describe("VcProductImage carousel dots", () => {
  it("names the breakpoint the dots hide from", () => {
    const wrapper = shallowMount(VcProductImage, { props: { images, hideBulletsFrom: "lg" } });

    expect(wrapper.classes()).toContain("vc-product-image--hide-bullets-from--lg");
  });

  it("keeps the dots at every width by default", () => {
    const wrapper = shallowMount(VcProductImage, { props: { images } });

    expect(wrapper.classes()).toEqual(["vc-product-image"]);
  });
});
