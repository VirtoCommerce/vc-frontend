import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h, toValue } from "vue";
import { registerPageBuilderSections } from "../sections";
import PageBuilderPage from "./page-builder-page.vue";
import { templateBlocks } from "./index";
import type { PropType } from "vue";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBreadcrumbs: (source: () => IBreadcrumb[]) => computed(() => [{ title: "Home", route: "/" }, ...toValue(source)]),
}));

const siteBuilder = vi.hoisted(() => ({ enabled: false }));

vi.mock("@/core/theme-snapshot", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/theme-snapshot")>()),
  isSiteBuilderEnabled: () => siteBuilder.enabled,
}));

vi.mock("./page-template.vue", async () => {
  const { defineComponent: define } = await import("vue");

  return {
    default: define({
      setup:
        (_, { slots }) =>
        () =>
          slots.default?.(),
    }),
  };
});

const VcBreadcrumbs = defineComponent({
  props: { items: { type: Array as PropType<IBreadcrumb[]>, default: () => [] } },
  setup: (props) => () => h("nav", props.items.map(({ title }) => title).join(" / ")),
});

const VcTypography = defineComponent({
  props: { tag: { type: String, default: "p" } },

  setup:
    (props, { slots }) =>
    () =>
      h(props.tag, slots.default?.()),
});

const BREADCRUMBS = { id: "crumbs", type: "breadcrumbs" };
const HEADING = { id: "heading", type: "page-heading", text: "Section heading" };

registerPageBuilderSections(templateBlocks);

function mountPage(settings: Record<string, unknown>, content: Array<Record<string, unknown>> = []) {
  const wrapper = mount(PageBuilderPage, {
    props: { settings, content, title: "About us" },
    global: { components: { VcBreadcrumbs, VcTypography } },
  });

  return {
    breadcrumbs: () => wrapper.findAll("nav").map((item) => item.text()),
    headings: () => wrapper.findAll("h1").map((item) => item.text()),
  };
}

describe("PageBuilderPage", () => {
  afterEach(() => {
    siteBuilder.enabled = false;
  });

  it("shows the breadcrumbs and the heading only as sections under Site Builder", () => {
    siteBuilder.enabled = true;
    const settingsOnly = mountPage({ header: "Settings heading" });
    const sections = mountPage({ header: "Settings heading", hideBreadcrumbs: true }, [BREADCRUMBS, HEADING]);

    expect([settingsOnly.breadcrumbs(), settingsOnly.headings()]).toEqual([[], []]);
    expect([sections.breadcrumbs(), sections.headings()]).toEqual([["Home / About us"], ["Section heading"]]);
  });

  it("shows the breadcrumbs and the heading of the page settings", () => {
    const page = mountPage({ header: "Settings heading" });

    expect(page.breadcrumbs()).toEqual(["Home / About us"]);
    expect(page.headings()).toEqual(["Settings heading"]);
  });

  it("shows the sections when the page settings hide both", () => {
    const page = mountPage({ hideBreadcrumbs: true }, [BREADCRUMBS, HEADING]);

    expect(page.breadcrumbs()).toEqual(["Home / About us"]);
    expect(page.headings()).toEqual(["Section heading"]);
  });

  it("shows the sections once when the page settings have them too", () => {
    const page = mountPage({ header: "Settings heading" }, [BREADCRUMBS, HEADING]);

    expect(page.breadcrumbs()).toEqual(["Home / About us"]);
    expect(page.headings()).toEqual(["Section heading"]);
  });

  it("replaces only what a section stands for", () => {
    const withBreadcrumbs = mountPage({ header: "Settings heading" }, [BREADCRUMBS]);
    const withHeading = mountPage({ header: "Settings heading" }, [HEADING]);

    expect(withBreadcrumbs.breadcrumbs()).toHaveLength(1);
    expect(withBreadcrumbs.headings()).toEqual(["Settings heading"]);
    expect(withHeading.breadcrumbs()).toHaveLength(1);
    expect(withHeading.headings()).toEqual(["Section heading"]);
  });

  it("does not bring the page settings back for a hidden section", () => {
    const page = mountPage({ header: "Settings heading" }, [
      { ...BREADCRUMBS, hidden: true },
      { ...HEADING, hidden: true },
    ]);

    expect(page.breadcrumbs()).toEqual([]);
    expect(page.headings()).toEqual([]);
  });

  it.each([undefined, "", "  "])("shows no heading for the text %j", (text) => {
    expect(mountPage({ hideBreadcrumbs: true }, [{ ...HEADING, text }]).headings()).toEqual([]);
  });
});
