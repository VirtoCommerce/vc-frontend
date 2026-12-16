import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import AppLogo from "./app-logo.vue";
import VcImage from "@/ui-kit/components/atoms/image/vc-image.vue";

const LOGO = "https://cdn.example.com/store.svg";
const DARK_LOGO = "https://cdn.example.com/store-white.svg";

const logoUrl = ref<string>();
const darkLogoUrl = ref<string>();

vi.mock("@/core/composables", () => ({ useWhiteLabeling: () => ({ logoUrl, darkLogoUrl }) }));

enableAutoUnmount(afterEach);

function mountLogo() {
  return mount(AppLogo, {
    global: { components: { VcImage }, mocks: { $context: { storeName: "Store" } } },
  });
}

describe("AppLogo", () => {
  beforeEach(() => {
    logoUrl.value = LOGO;
    darkLogoUrl.value = undefined;
  });

  it("shows the main logo alone, eager and named the store, when the store has no logo for dark backgrounds", () => {
    const wrapper = mountLogo();
    const images = wrapper.findAll("img");

    expect(wrapper.classes()).toEqual(["app-logo"]);
    expect(images).toHaveLength(1);
    expect(images[0].classes()).toContain("app-logo__image--on-light");
    expect(images[0].attributes()).toMatchObject({ src: LOGO, alt: "Store", loading: "eager" });
  });

  it("shows the main logo alone when the logo for dark backgrounds is the same image", () => {
    darkLogoUrl.value = LOGO;
    const wrapper = mountLogo();

    expect(wrapper.classes()).not.toContain("app-logo--paired");
    expect(wrapper.findAll("img")).toHaveLength(1);
  });

  // Which of the two shows is the surface colour's call, in CSS; the hidden one is display: none, out of the
  // accessibility tree, so each may carry the name.
  it("renders both logos of a pair, each eager and named the store", () => {
    darkLogoUrl.value = DARK_LOGO;
    const wrapper = mountLogo();
    const [light, dark] = wrapper.findAll("img");

    expect(wrapper.classes()).toContain("app-logo--paired");
    expect(light.classes()).toContain("app-logo__image--on-light");
    expect(light.attributes()).toMatchObject({ src: LOGO, alt: "Store", loading: "eager" });
    expect(dark.classes()).toContain("app-logo__image--on-dark");
    expect(dark.attributes()).toMatchObject({ src: DARK_LOGO, alt: "Store", loading: "eager" });
  });

  it("shows the main logo in place of a logo for dark backgrounds that fails to load", async () => {
    darkLogoUrl.value = DARK_LOGO;
    const dark = mountLogo().get(".app-logo__image--on-dark");

    await dark.trigger("error");

    expect(dark.attributes("src")).toBe(LOGO);
  });

  it("drops the logo for dark backgrounds when the store's pair loses it", async () => {
    darkLogoUrl.value = DARK_LOGO;
    const wrapper = mountLogo();

    darkLogoUrl.value = undefined;
    await nextTick();

    expect(wrapper.classes()).not.toContain("app-logo--paired");
    expect(wrapper.findAll("img")).toHaveLength(1);
  });
});
