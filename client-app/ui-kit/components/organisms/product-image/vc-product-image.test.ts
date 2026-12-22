import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { BREAKPOINTS } from "@/ui-kit/constants";
import VcProductImage from "./vc-product-image.vue";

const source = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "vc-product-image.scss"), "utf8");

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
