import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import CaptchaWidget from "./captcha-widget.vue";

const { renderCaptchaWidget } = vi.hoisted(() => ({ renderCaptchaWidget: vi.fn() }));

vi.mock("../utils/providers", () => ({ renderCaptchaWidget }));
vi.mock("@/core/composables", () => ({ useDarkMode: () => ({ isDark: ref(false) }) }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ locale: ref("en") }) }));

function mountWidget() {
  return mount(CaptchaWidget, {
    attachTo: document.body,
    props: { challenge: { provider: "Turnstile", siteKey: "key" } },
    global: {
      mocks: { $t: (key: string) => key },
      stubs: {
        VcLoaderWithText: { props: ["text"], template: "<span>{{ text }}</span>" },
        VcAlert: { template: "<div><slot /><slot name='actions' /></div>" },
        VcButton: { template: "<button type='button'><slot /></button>" },
      },
    },
  });
}

describe("captcha-widget", () => {
  let wrapper: ReturnType<typeof mountWidget>;

  beforeEach(() => {
    renderCaptchaWidget.mockReset();
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it("announces the loading and the load error in regions that are always in the page", async () => {
    let fail: (error: Error) => void = () => {};
    renderCaptchaWidget.mockReturnValue(new Promise((_resolve, reject) => (fail = reject)));
    wrapper = mountWidget();
    await wrapper.vm.$nextTick();
    const status = wrapper.get("[role=status]");
    const alert = wrapper.get("[role=alert]");

    expect(status.text()).toBe("shared.captcha.widget.loading");
    expect(alert.text()).toBe("");

    fail(new Error("blocked"));
    await flushPromises();

    expect(status.text()).toBe("");
    expect(alert.text()).toContain("shared.captcha.widget.load_error");
    expect(wrapper.get("[role=alert]").element).toBe(alert.element);
  });

  it("keeps the focus inside the widget when the check is loaded again", async () => {
    renderCaptchaWidget.mockRejectedValueOnce(new Error("blocked")).mockResolvedValueOnce({ dispose: vi.fn() });
    wrapper = mountWidget();
    await flushPromises();
    const button = wrapper.get("button");
    button.element.focus();

    await button.trigger("click");
    await flushPromises();

    expect(wrapper.find("button").exists()).toBe(false);
    expect(document.activeElement).not.toBe(document.body);
    expect(wrapper.element.contains(document.activeElement)).toBe(true);
  });
});
