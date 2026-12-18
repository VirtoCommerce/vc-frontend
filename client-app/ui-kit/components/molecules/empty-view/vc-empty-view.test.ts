import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { Logger } from "@/ui-kit/utilities/logger";
import { loadEmptyViewDrawing, resetEmptyViewWarnings } from "./vc-empty-view-media";
import VcEmptyView from "./vc-empty-view.vue";
import type { VueWrapper } from "@vue/test-utils";

vi.mock("./vc-empty-view-media", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./vc-empty-view-media")>()),
  loadEmptyViewDrawing: vi.fn(),
}));

const loadMock = vi.mocked(loadEmptyViewDrawing);

const VcIconStub = { name: "VcIcon", props: ["name", "variant"], template: "<i />" };

type PropsType = InstanceType<typeof VcEmptyView>["$props"];

const stubs = { VcIcon: VcIconStub };

async function mountView(
  props: PropsType = {},
  slots: Record<string, string> = {},
  attrs: Record<string, string> = {},
) {
  const wrapper = mount(VcEmptyView, { props, slots, attrs, global: { stubs } });
  await flushPromises();
  return wrapper;
}

const glyphOf = (wrapper: VueWrapper) => wrapper.findComponent(VcIconStub).props("name") as string | undefined;
const pictureOf = (wrapper: VueWrapper) => wrapper.find(".vc-empty-view__picture svg").attributes("data-name");
const COLOR_MODIFIER = /^vc-empty-view--color--(.+)$/;
const colorOf = (wrapper: VueWrapper) =>
  wrapper
    .classes()
    .map((name) => COLOR_MODIFIER.exec(name)?.[1])
    .find(Boolean);

enableAutoUnmount(afterEach);

beforeEach(() => {
  loadMock.mockReset();
  loadMock.mockImplementation(async (name) => `<svg data-name="${name}"></svg>`);
  resetEmptyViewWarnings();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("VcEmptyView variant picks the artwork and the default colour", () => {
  it("empty + a drawing name: that drawing, its own glyph and colour", async () => {
    const wrapper = await mountView({ icon: "orders", size: "lg" });

    expect(pictureOf(wrapper)).toBe("orders");
    expect(glyphOf(wrapper)).toBe("receipt-text");
    expect(colorOf(wrapper)).toBe("primary");
  });

  it("empty + a drawing with its own colour", async () => {
    expect(colorOf(await mountView({ icon: "access-denied", size: "md" }))).toBe("danger");
    expect(colorOf(await mountView({ icon: "not-found", size: "md" }))).toBe("secondary");
  });

  it("empty + any other name: that glyph, primary, no drawing", async () => {
    const wrapper = await mountView({ icon: "outline-order", size: "lg" });

    expect(glyphOf(wrapper)).toBe("outline-order");
    expect(colorOf(wrapper)).toBe("primary");
    expect(loadMock).not.toHaveBeenCalled();
    expect(wrapper.find(".vc-empty-view__picture").exists()).toBe(false);
  });

  it("search: the no-results drawing, the search-x glyph, secondary", async () => {
    const wrapper = await mountView({ variant: "search", size: "lg" });

    expect(pictureOf(wrapper)).toBe("no-results");
    expect(glyphOf(wrapper)).toBe("search-x");
    expect(colorOf(wrapper)).toBe("secondary");
  });

  it("error: the error drawing, the cloud-off glyph, danger", async () => {
    const wrapper = await mountView({ variant: "error", size: "lg" });

    expect(pictureOf(wrapper)).toBe("error");
    expect(glyphOf(wrapper)).toBe("cloud-off");
    expect(colorOf(wrapper)).toBe("danger");
  });

  it("draws the kit's own glyphs from the outline set and leaves a consumer's glyph to the app setting", async () => {
    expect((await mountView({ icon: "orders" })).findComponent(VcIconStub).props("variant")).toBe("outline");
    expect((await mountView({ variant: "search" })).findComponent(VcIconStub).props("variant")).toBe("outline");
    expect((await mountView({ icon: "outline-order" })).findComponent(VcIconStub).props("variant")).toBeUndefined();
  });
});

describe("VcEmptyView icon counts only for empty", () => {
  it.each(["search", "error"] as const)("%s ignores icon", async (variant) => {
    const wrapper = await mountView({ variant, icon: "orders", size: "lg" });

    expect(pictureOf(wrapper)).not.toBe("orders");
    expect(glyphOf(wrapper)).not.toBe("receipt-text");
  });

  it("switches the artwork with the toggle idiom", async () => {
    const wrapper = await mountView({ variant: "empty", icon: "orders", size: "lg" });

    expect(pictureOf(wrapper)).toBe("orders");

    await wrapper.setProps({ variant: "search" });
    await flushPromises();

    expect(pictureOf(wrapper)).toBe("no-results");
    expect(glyphOf(wrapper)).toBe("search-x");
    expect(colorOf(wrapper)).toBe("secondary");

    await wrapper.setProps({ variant: "empty" });
    await flushPromises();

    expect(pictureOf(wrapper)).toBe("orders");
    expect(colorOf(wrapper)).toBe("primary");
  });
});

describe("VcEmptyView color overrides the medallion only", () => {
  it.each([
    [{ icon: "orders" }, "orders"],
    [{ variant: "search" }, "no-results"],
    [{ variant: "error" }, "error"],
  ] as const)("%o keeps its drawing and takes the colour", async (props, drawing) => {
    const wrapper = await mountView({ ...props, color: "success", size: "lg" });

    expect(colorOf(wrapper)).toBe("success");
    expect(pictureOf(wrapper)).toBe(drawing);
  });

  it("colours a glyph-only medallion", async () => {
    expect(colorOf(await mountView({ icon: "bell", color: "warning" }))).toBe("warning");
  });
});

describe("VcEmptyView #icon replaces the whole media", () => {
  it("renders the slot instead of the medallion and the drawing", async () => {
    const wrapper = await mountView({ icon: "orders", size: "xl" }, { icon: '<img data-test-id="own-art" alt="">' });

    expect(wrapper.find('[data-test-id="own-art"]').exists()).toBe(true);
    expect(wrapper.find(".vc-empty-view__plate").exists()).toBe(false);
    expect(wrapper.find(".vc-empty-view__picture").exists()).toBe(false);
  });

  it("never hides the slot content from assistive technology", async () => {
    const wrapper = await mountView({}, { icon: '<img data-test-id="own-art" alt="A meaningful picture">' });

    expect(wrapper.get('[data-test-id="own-art"]').element.closest("[aria-hidden]")).toBeNull();
  });

  it("hides the kit's own medallion and drawing from assistive technology", async () => {
    const wrapper = await mountView({ icon: "orders", size: "lg" });

    expect(wrapper.get(".vc-empty-view__plate").attributes("aria-hidden")).toBe("true");
    expect(wrapper.get(".vc-empty-view__picture").attributes("aria-hidden")).toBe("true");
    expect(wrapper.get(".vc-empty-view__media").attributes("aria-hidden")).toBeUndefined();
  });
});

describe("VcEmptyView media per size", () => {
  it.each(["sm", "md"] as const)("%s: the medallion only, and never fetches a drawing", async (size) => {
    const wrapper = await mountView({ icon: "orders", size });

    expect(glyphOf(wrapper)).toBe("receipt-text");
    expect(wrapper.find(".vc-empty-view__picture").exists()).toBe(false);
    expect(loadMock).not.toHaveBeenCalled();
  });

  it.each(["auto", "lg", "xl"] as const)("%s: fetches the drawing and keeps the medallion behind it", async (size) => {
    const wrapper = await mountView({ icon: "orders", size });

    expect(loadMock).toHaveBeenCalledWith("orders");
    expect(pictureOf(wrapper)).toBe("orders");
    // The step's CSS shows one of the two: the medallion gives way only to a drawing in front of it.
    expect(wrapper.find(".vc-empty-view__picture + .vc-empty-view__plate").exists()).toBe(true);
  });

  it.each(["auto", "lg", "xl"] as const)("%s: a glyph-only icon keeps its medallion, with no drawing", async (size) => {
    const wrapper = await mountView({ icon: "outline-order", size });

    expect(wrapper.find(".vc-empty-view__plate").exists()).toBe(true);
    expect(wrapper.find(".vc-empty-view__picture").exists()).toBe(false);
  });

  it("holds the drawing's frame while it loads, so the medallion never shows first", async () => {
    const answers = new Map<string, (svg: string) => void>();
    loadMock.mockImplementation((name) => new Promise((resolve) => answers.set(String(name), resolve)));

    const wrapper = mount(VcEmptyView, { props: { icon: "orders", size: "xl" }, global: { stubs } });

    expect(wrapper.find(".vc-empty-view__picture + .vc-empty-view__plate").exists()).toBe(true);

    answers.get("orders")?.('<svg data-name="orders"></svg>');
    await flushPromises();

    expect(pictureOf(wrapper)).toBe("orders");
  });

  it("holds the frame for a new drawing after a failed one", async () => {
    const answers = new Map<string, (svg: string) => void>();
    loadMock.mockResolvedValueOnce("");

    const wrapper = await mountView({ icon: "orders", size: "xl" });

    expect(wrapper.find(".vc-empty-view__picture").exists()).toBe(false);

    loadMock.mockImplementation((name) => new Promise((resolve) => answers.set(String(name), resolve)));
    await wrapper.setProps({ icon: "lists" });

    expect(wrapper.find(".vc-empty-view__picture + .vc-empty-view__plate").exists()).toBe(true);

    answers.get("lists")?.('<svg data-name="lists"></svg>');
    await flushPromises();

    expect(pictureOf(wrapper)).toBe("lists");
  });

  it("keeps the medallion when the drawing fails to load", async () => {
    loadMock.mockResolvedValue("");

    const wrapper = await mountView({ icon: "orders", size: "xl" });

    expect(wrapper.find(".vc-empty-view__picture").exists()).toBe(false);
    expect(glyphOf(wrapper)).toBe("receipt-text");
  });

  it("renders no media without an icon", async () => {
    expect((await mountView({ text: "Nothing" })).find(".vc-empty-view__media").exists()).toBe(false);
  });

  it("puts the size on the root, except the base sm", async () => {
    expect((await mountView()).classes()).toContain("vc-empty-view--size--auto");
    expect((await mountView({ size: "xl" })).classes()).toContain("vc-empty-view--size--xl");
    expect((await mountView({ size: "sm" })).classes()).toEqual(["vc-empty-view", "vc-empty-view--color--primary"]);
  });

  it("keeps the latest drawing when an earlier load answers last", async () => {
    const answers = new Map<string, (svg: string) => void>();
    loadMock.mockImplementation((name) => new Promise((resolve) => answers.set(String(name), resolve)));

    const wrapper = mount(VcEmptyView, { props: { icon: "cart", size: "lg" }, global: { stubs } });
    await wrapper.setProps({ icon: "lists" });

    answers.get("lists")?.('<svg data-name="lists"></svg>');
    await flushPromises();
    answers.get("cart")?.('<svg data-name="cart"></svg>');
    await flushPromises();

    expect(pictureOf(wrapper)).toBe("lists");
  });
});

describe("VcEmptyView text block and slots", () => {
  it("renders the title, the description and the hint", async () => {
    const wrapper = await mountView({ text: "No orders yet", description: "Orders show up here.", hint: "Code 1" });

    expect(wrapper.get(".vc-empty-view__text").text()).toBe("No orders yet");
    expect(wrapper.get(".vc-empty-view__description").text()).toBe("Orders show up here.");
    expect(wrapper.get(".vc-empty-view__hint").text()).toBe("Code 1");
  });

  it.each([
    ["the text prop", { text: "Title" }, {}, true],
    ["the #text slot", {}, { text: "<h1>Title</h1>" }, true],
    ["the description prop", { description: "Line" }, {}, false],
    ["the #description slot", {}, { description: "<b>Line</b>" }, false],
  ] as const)("renders the text block from %s alone", async (_source, props, slots, isTitle) => {
    const wrapper = await mountView(props, slots);

    expect(wrapper.find(".vc-empty-view__content").exists()).toBe(true);
    expect(wrapper.find(".vc-empty-view__text").exists()).toBe(isTitle);
    expect(wrapper.find(".vc-empty-view__description").exists()).toBe(!isTitle);
  });

  it("#text fills the title box, e.g. with the page's h1", async () => {
    const wrapper = await mountView({ text: "Ignored" }, { text: "<h1>Page not found</h1>" });

    expect(wrapper.get(".vc-empty-view__text h1").text()).toBe("Page not found");
    expect(wrapper.text()).not.toContain("Ignored");
  });

  it("#description fills the description box", async () => {
    const wrapper = await mountView({ text: "Title" }, { description: "<b>Rich</b> text" });

    expect(wrapper.get(".vc-empty-view__description b").text()).toBe("Rich");
  });

  it("the default slot replaces the whole text block", async () => {
    const wrapper = await mountView(
      { text: "Title", description: "Description" },
      { default: '<p data-test-id="own-text">Own</p>' },
    );

    expect(wrapper.find('[data-test-id="own-text"]').exists()).toBe(true);
    expect(wrapper.find(".vc-empty-view__text").exists()).toBe(false);
    expect(wrapper.find(".vc-empty-view__description").exists()).toBe(false);
  });

  it("shows and drops the text box as a conditional slot comes and goes", async () => {
    const Host = defineComponent({
      components: { VcEmptyView },
      props: { ready: Boolean },
      template: '<VcEmptyView><template v-if="ready" #default>Loaded</template></VcEmptyView>',
    });
    const wrapper = mount(Host, { props: { ready: false }, global: { stubs } });

    await wrapper.setProps({ ready: true });
    expect(wrapper.get(".vc-empty-view__content").text()).toBe("Loaded");

    await wrapper.setProps({ ready: false });
    expect(wrapper.find(".vc-empty-view__content").exists()).toBe(false);
  });

  it("renders the button slot", async () => {
    const wrapper = await mountView({ text: "Empty" }, { button: '<button data-test-id="cta">Go</button>' });

    expect(wrapper.find(".vc-empty-view__buttons [data-test-id='cta']").exists()).toBe(true);
  });

  it("renders no empty boxes", async () => {
    const wrapper = await mountView({ icon: "bell" });

    expect(wrapper.find(".vc-empty-view__content").exists()).toBe(false);
    expect(wrapper.find(".vc-empty-view__buttons").exists()).toBe(false);
    expect(wrapper.find(".vc-empty-view__hint").exists()).toBe(false);
  });
});

describe("VcEmptyView DEV warnings", () => {
  it("warns once that `title` is not the title", async () => {
    const warn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);

    await mountView({}, {}, { title: "No orders" });
    await mountView({}, {}, { title: "No orders" });

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("`title`");
  });

  it.each(["empty", "search", "error"] as const)("stays quiet for the %s variant", async (variant) => {
    const warn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);

    await mountView({ variant, size: "md" });

    expect(warn).not.toHaveBeenCalled();
  });

  it("warns once about an unknown variant and shows no artwork", async () => {
    const warn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
    const props = { variant: "missing", icon: "orders" } as unknown as PropsType;

    const wrapper = await mountView(props);
    await mountView(props);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('"missing"');
    expect(wrapper.find(".vc-empty-view__media").exists()).toBe(false);
  });

  describe("auto with no width", () => {
    let offsetParent: PropertyDescriptor | undefined;

    beforeEach(() => {
      offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
      // jsdom lays nothing out: here a view in the document is rendered, one outside it is not.
      Object.defineProperty(HTMLElement.prototype, "offsetParent", {
        configurable: true,
        get(this: HTMLElement) {
          return this.isConnected ? this.parentElement : null;
        },
      });
    });

    afterEach(() => {
      if (offsetParent) {
        Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParent);
      }
      document.body.innerHTML = "";
    });

    it("warns once when an auto view measures 0 width", async () => {
      const warn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);

      mount(VcEmptyView, { attachTo: document.body, global: { stubs } });
      mount(VcEmptyView, { attachTo: document.body, global: { stubs } });
      await flushPromises();

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[0]).toContain("explicit size");
    });

    it("stays quiet for an explicit size, a measured width or a view that is not rendered", async () => {
      const warn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);

      mount(VcEmptyView, { props: { size: "md" }, attachTo: document.body, global: { stubs } });

      const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 320 } as DOMRect);
      mount(VcEmptyView, { attachTo: document.body, global: { stubs } });
      rect.mockRestore();

      mount(VcEmptyView, { global: { stubs } });
      await flushPromises();

      expect(warn).not.toHaveBeenCalled();
    });
  });
});
