import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import HeaderPod from "./header-pod.vue";

enableAutoUnmount(afterEach);

describe("HeaderPod", () => {
  it("is a plain button around its content", () => {
    const wrapper = mount(HeaderPod, { slots: { default: "<span>AS</span>" } });

    expect(wrapper.element.tagName).toBe("BUTTON");
    expect(wrapper.attributes("type")).toBe("button");
    expect(wrapper.html()).toContain("<span>AS</span>");
  });

  it("takes the opened look only while opened", async () => {
    const wrapper = mount(HeaderPod);

    expect(wrapper.classes()).toEqual(["header-pod"]);

    await wrapper.setProps({ opened: true });

    expect(wrapper.classes()).toEqual(["header-pod", "header-pod--opened"]);
  });

  it("puts the attributes and the listeners it is given on the button", async () => {
    const onClick = vi.fn();
    const wrapper = mount(HeaderPod, {
      attrs: { "aria-label": "Account menu", "aria-expanded": "false", "data-test-id": "account-button", onClick },
    });

    await wrapper.trigger("click");

    expect(wrapper.attributes()).toMatchObject({
      "aria-label": "Account menu",
      "aria-expanded": "false",
      "data-test-id": "account-button",
    });
    expect(onClick).toHaveBeenCalledOnce();
  });
});
