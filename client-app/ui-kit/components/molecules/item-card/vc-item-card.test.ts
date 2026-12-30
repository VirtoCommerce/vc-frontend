import { enableAutoUnmount, mount, RouterLinkStub } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick, ref } from "vue";
import { VcIcon } from "@/ui-kit/components/atoms";
import { createWrapperFactory } from "@/ui-kit/test-mocks/wrapper-factory";
import VcItemCard from "./vc-item-card.vue";
import type { MockInstance } from "vitest";

const ROUTE = { name: "OrderDetails", params: { orderId: "1" } };

let warn: MockInstance<typeof console.warn>;

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.stubEnv("DEV", true);
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
  vi.unstubAllEnvs();
});

const mountCard = createWrapperFactory(mount, VcItemCard, {
  global: { stubs: { RouterLink: RouterLinkStub, "router-link": RouterLinkStub, VcIcon: true } },
});

const part = (name: string) => `[data-test-id="item-card-${name}"]`;

const cardWarnings = () => warn.mock.calls.map(([message]) => String(message)).filter((m) => m.includes("VcItemCard"));

describe("VcItemCard link", () => {
  it("links the title to a route", () => {
    const wrapper = mountCard({ props: { title: "CO-1", to: ROUTE } });
    const link = wrapper.getComponent(RouterLinkStub);

    expect(link.props("to")).toEqual(ROUTE);
    expect(link.text()).toBe("CO-1");
    expect(wrapper.classes()).toContain("vc-item-card--link");
  });

  it("links the title to an external address", () => {
    const wrapper = mountCard({ props: { title: "CO-1", externalLink: "https://example.com/1" } });

    expect(wrapper.get("a").attributes("href")).toBe("https://example.com/1");
    expect(wrapper.get("a").attributes("rel")).toBeUndefined();
    expect(wrapper.classes()).toContain("vc-item-card--link");
  });

  it("opens the route when `externalLink` is set too", () => {
    const wrapper = mountCard({ props: { title: "CO-1", to: ROUTE, externalLink: "https://example.com/1" } });

    expect(wrapper.getComponent(RouterLinkStub).props("to")).toEqual(ROUTE);
    expect(wrapper.get("a").attributes("href")).not.toBe("https://example.com/1");
  });

  it.each([{ to: ROUTE }, { externalLink: "https://example.com/1" }])(
    "protects the opener in a new tab: %o",
    (linkProps) => {
      const link = mountCard({ props: { title: "CO-1", target: "_blank", ...linkProps } }).get("a");

      expect(link.attributes()).toMatchObject({ target: "_blank", rel: "noopener noreferrer" });
    },
  );

  it("shows plain text without a link", () => {
    const wrapper = mountCard({ props: { title: "CO-1" } });

    expect(wrapper.find("a").exists()).toBe(false);
    expect(wrapper.text()).toBe("CO-1");
    expect(wrapper.classes()).not.toContain("vc-item-card--link");
  });

  it.each([{ to: ROUTE }, { externalLink: "https://example.com/1" }])(
    "drops the link when disabled: %o",
    (linkProps) => {
      const wrapper = mountCard({ props: { title: "CO-1", disabled: true, ...linkProps } });

      expect(wrapper.find("a").exists()).toBe(false);
      expect(wrapper.text()).toBe("CO-1");
      expect(wrapper.classes()).toContain("vc-item-card--disabled");
      expect(wrapper.classes()).not.toContain("vc-item-card--link");
    },
  );

  it.each([
    ["a route", { to: ROUTE }, "a"],
    ["an external address", { externalLink: "https://example.com/1" }, "a"],
    ["no link", {}, "span"],
  ])("gives the full text of a cut title with %s", (_, linkProps, tag) => {
    const title = mountCard({ props: { title: "PurchaseOrder_2026_12_01", ...linkProps } }).get("[title]");

    expect(title.element.localName).toBe(tag);
    expect(title.attributes("title")).toBe("PurchaseOrder_2026_12_01");
    expect(title.text()).toBe("PurchaseOrder_2026_12_01");
  });

  it("replaces the title and its link with #title", () => {
    const wrapper = mountCard({ props: { title: "CO-1", to: ROUTE }, slots: { title: "Custom" } });

    expect(wrapper.text()).toBe("Custom");
    expect(wrapper.find("a").exists()).toBe(false);
    expect(wrapper.classes()).not.toContain("vc-item-card--link");
  });
});

describe("VcItemCard content", () => {
  it("shows a zero title and a zero value", () => {
    expect(mountCard({ props: { title: 0 } }).text()).toBe("0");
    expect(
      mountCard({ props: { title: "CO-1", value: 0 } })
        .get(part("context"))
        .text(),
    ).toBe("0");
  });

  it("renders no row for empty texts", () => {
    const wrapper = mountCard({ props: { title: "CO-1", description: "", value: "" } });

    expect(wrapper.find(part("context")).exists()).toBe(false);
  });

  it("shows the description without a value", () => {
    const context = mountCard({ props: { title: "CO-1", description: "Dec 1" } }).get(part("context"));

    expect(context.text()).toBe("Dec 1");
    expect(context.element.children).toHaveLength(1);
  });

  it("fills the context row from the slots", () => {
    const wrapper = mountCard({ props: { title: "CO-1" }, slots: { description: "Dec 1", value: "$5" } });
    const texts = [...wrapper.get(part("context")).element.children].map((element) => element.textContent);

    expect(texts).toEqual(["Dec 1", "$5"]);
  });

  it("names a meta text for screen readers", () => {
    const wrapper = mountCard({
      props: { title: "Q-1", meta: [{ icon: "clock", hiddenLabel: "Expires", text: "Dec 9" }, { text: "Acme" }] },
    });

    expect(wrapper.get(part("footer")).text()).toMatch(/^Expires\s+Dec 9\s*Acme$/);
    expect(wrapper.findAllComponents(VcIcon).map((icon) => icon.props("name"))).toEqual(["clock"]);
  });

  it("leaves out a meta item without text", () => {
    const wrapper = mountCard({
      props: {
        title: "Q-1",
        meta: [{ icon: "mail", hiddenLabel: "Email" }, { icon: "phone", text: "" }, { text: "Acme" }],
      },
    });

    expect(wrapper.get(part("footer")).text()).toBe("Acme");
    expect(wrapper.findComponent(VcIcon).exists()).toBe(false);
  });

  it("renders no footer when no meta item has text", () => {
    const wrapper = mountCard({ props: { title: "Q-1", meta: [{ icon: "mail", hiddenLabel: "Email", text: "" }] } });

    expect(wrapper.find(part("footer")).exists()).toBe(false);
  });

  it("hides the initials from screen readers", () => {
    const wrapper = mountCard({ props: { title: "Ann Lee", initials: "AL" } });

    expect(wrapper.get('[aria-hidden="true"]').text()).toBe("AL");
  });

  it("replaces the initials with #prepend", () => {
    const wrapper = mountCard({ props: { title: "Ann Lee", initials: "AL" }, slots: { prepend: "Dot" } });

    expect(wrapper.get(part("prepend")).text()).toBe("Dot");
    expect(wrapper.text()).not.toContain("AL");
  });

  it.each([
    ["prepend", "prepend"],
    ["title", "custom-title"],
    ["actions", "actions"],
    ["description", "context"],
    ["value", "context"],
    ["default", "content"],
    ["status", "footer"],
  ])("renders nothing for an empty #%s until its content appears", async (slot, name) => {
    const isShown = ref(false);
    const wrapper = mount(
      defineComponent({
        components: { VcItemCard },
        setup: () => ({ isShown }),
        template: `<VcItemCard title="CO-1"><template #${slot}><i v-if="isShown">Late</i></template></VcItemCard>`,
      }),
    );

    expect(wrapper.find(part(name)).exists()).toBe(false);

    isShown.value = true;
    await nextTick();

    expect(wrapper.get(part(name)).text()).toBe("Late");
  });
});

describe("VcItemCard DEV warnings", () => {
  it.each([
    ["no title", {}, {}, "no title"],
    ["#title with `to`", { to: ROUTE }, { title: "Custom" }, "`#title` replaces"],
    ["#title with `externalLink`", { externalLink: "/a" }, { title: "Custom" }, "`#title` replaces"],
    ["`to` with `externalLink`", { title: "CO-1", to: ROUTE, externalLink: "/a" }, {}, "`to` wins"],
    ["#prepend with `initials`", { title: "Ann", initials: "A" }, { prepend: "Dot" }, "`#prepend` replaces"],
  ])("warns once about %s", async (_, props, slots, message) => {
    const wrapper = mountCard({ props, slots });

    expect(cardWarnings()).toHaveLength(1);

    await wrapper.setProps({ description: "Changed" });

    expect(cardWarnings()).toEqual([expect.stringContaining(message)]);
  });

  it("warns about a conflict that appears later", async () => {
    const wrapper = mountCard({ props: { title: "CO-1", to: ROUTE } });

    expect(cardWarnings()).toEqual([]);

    await wrapper.setProps({ externalLink: "/a" });

    expect(cardWarnings()).toHaveLength(1);
  });

  it.each([{ title: "CO-1", target: "_blank" as const }, { title: 0 }])("accepts %o", (props) => {
    mountCard({ props });

    expect(cardWarnings()).toEqual([]);
  });
});
