import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadEmptyIconRaw } from "@/ui-kit/utilities/empty-icons";
import VcEmptyIcon from "./vc-empty-icon.vue";
import type { VueWrapper } from "@vue/test-utils";

vi.mock("@/ui-kit/utilities/empty-icons", () => ({ loadEmptyIconRaw: vi.fn() }));

const loadMock = vi.mocked(loadEmptyIconRaw);

// The template starts with an eslint comment, so the wrapper's root node is that comment, not the span.
const styleOf = (wrapper: VueWrapper) => wrapper.get(".vc-empty-icon").attributes("style") ?? "";

beforeEach(() => {
  loadMock.mockReset();
  loadMock.mockImplementation(async (name) => `<svg data-name="${name}"></svg>`);
});

describe("VcEmptyIcon size", () => {
  it("passes a number as px", async () => {
    const wrapper = mount(VcEmptyIcon, { props: { name: "orders", size: 120 } });
    await flushPromises();

    expect(styleOf(wrapper)).toContain("--props-size: 120px");
  });

  it("passes a CSS length verbatim", async () => {
    const wrapper = mount(VcEmptyIcon, { props: { name: "orders", size: "7.5rem" } });
    await flushPromises();

    expect(styleOf(wrapper)).toContain("--props-size: 7.5rem");
  });

  it("leaves the size to the token when it is empty or not set", async () => {
    for (const size of ["", undefined]) {
      const wrapper = mount(VcEmptyIcon, { props: { name: "orders", size } });
      await flushPromises();

      expect(styleOf(wrapper)).not.toContain("--props-size");
    }
  });
});

describe("VcEmptyIcon loading", () => {
  it("renders the drawing of its name", async () => {
    const wrapper = mount(VcEmptyIcon, { props: { name: "orders" } });
    await flushPromises();

    expect(loadMock).toHaveBeenCalledWith("orders");
    expect(wrapper.find('svg[data-name="orders"]').exists()).toBe(true);
  });

  it("keeps the latest name's drawing when an earlier load answers last", async () => {
    const answers = new Map<string, (svg: string) => void>();
    loadMock.mockImplementation((name) => new Promise((resolve) => answers.set(String(name), resolve)));

    const wrapper = mount(VcEmptyIcon, { props: { name: "cart" } });
    await wrapper.setProps({ name: "lists" });

    answers.get("lists")?.('<svg data-name="lists"></svg>');
    await flushPromises();
    answers.get("cart")?.('<svg data-name="cart"></svg>');
    await flushPromises();

    expect(wrapper.find('svg[data-name="lists"]').exists()).toBe(true);
    expect(wrapper.find('svg[data-name="cart"]').exists()).toBe(false);
  });
});
