import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import DemoHomeHero from "./demo-home-hero.vue";

const hasRouteMock = vi.hoisted(() => vi.fn());

vi.mock("vue-router", () => ({ useRouter: () => ({ hasRoute: hasRouteMock }) }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

enableAutoUnmount(afterEach);

const VcButton = { props: ["to"], template: "<a><slot /></a>" };

function mountHero(hasQuotes: boolean) {
  hasRouteMock.mockReturnValue(hasQuotes);

  return mount(DemoHomeHero, {
    global: {
      stubs: {
        VcButton,
        VcTypography: { template: "<h1><slot /></h1>" },
        VcImage: true,
        VcWidget: { template: '<section><slot name="default-container" /></section>' },
        DemoHomeHeroLink: true,
      },
    },
  });
}

const quoteButton = (wrapper: ReturnType<typeof mountHero>) =>
  wrapper
    .findAllComponents(VcButton)
    .find((button) => button.attributes("data-test-id") === "hero-request-quote-button");

describe("DemoHomeHero", () => {
  it("links the request-a-quote button to the quotes page when the router has it", () => {
    const wrapper = mountHero(true);

    expect(hasRouteMock).toHaveBeenCalledWith("Quotes");
    expect(quoteButton(wrapper)?.props("to")).toEqual({ name: "Quotes" });
  });

  it("leaves the request-a-quote button out when the router has no quotes page", () => {
    const wrapper = mountHero(false);

    expect(quoteButton(wrapper)).toBeUndefined();
    expect(wrapper.findAllComponents(VcButton)).toHaveLength(1);
  });
});
