import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h, toValue } from "vue";
import { registerPageBuilderSections } from "../sections";
import PageBuilderPage from "./page-builder-page.vue";
import { templateBlocks } from "./index";
import type { DOMWrapper } from "@vue/test-utils";
import type { PropType } from "vue";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBreadcrumbs: (source: () => IBreadcrumb[]) => computed(() => [{ title: "Home", route: "/" }, ...toValue(source)]),
}));

const theme = vi.hoisted(() => ({ applied: false }));

vi.mock("@/core/theme-snapshot", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/theme-snapshot")>()),
  useThemeSnapshot: () => ({ theme: computed(() => (theme.applied ? {} : undefined)) }),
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

function mountPage(
  settings: Record<string, unknown>,
  content: Array<Record<string, unknown>> = [],
  title = "About us",
) {
  const wrapper = mount(PageBuilderPage, {
    props: { settings, content, title },
    global: { components: { VcBreadcrumbs, VcTypography } },
  });

  const drawn = (item: DOMWrapper<Element>) =>
    `${item.element.closest(".page-builder-page__header") ? "settings" : "section"}: ${item.text()}`;

  return {
    breadcrumbs: () => wrapper.findAll("nav").map(drawn),
    headings: () => wrapper.findAll("h1").map(drawn),
  };
}

describe("PageBuilderPage", () => {
  afterEach(() => {
    theme.applied = false;
  });

  it("shows the breadcrumbs only as a section under a Site Builder theme, and the heading of the page settings too", () => {
    theme.applied = true;
    const settingsOnly = mountPage({ header: "Settings heading" });
    const sections = mountPage({ header: "Settings heading", hideBreadcrumbs: true }, [BREADCRUMBS, HEADING]);

    expect([settingsOnly.breadcrumbs(), settingsOnly.headings()]).toEqual([[], ["settings: Settings heading"]]);
    expect([sections.breadcrumbs(), sections.headings()]).toEqual([
      ["section: Home / About us"],
      ["section: Section heading"],
    ]);
  });

  it("shows the breadcrumbs and the heading of the page settings", () => {
    const page = mountPage({ header: "Settings heading" });

    expect(page.breadcrumbs()).toEqual(["settings: Home / About us"]);
    expect(page.headings()).toEqual(["settings: Settings heading"]);
  });

  it("shows nothing from page settings that hide the breadcrumbs and have no heading", () => {
    const page = mountPage({ hideBreadcrumbs: true });

    expect(page.breadcrumbs()).toEqual([]);
    expect(page.headings()).toEqual([]);
  });

  it("shows the sections when the page settings hide both", () => {
    const page = mountPage({ hideBreadcrumbs: true }, [BREADCRUMBS, HEADING]);

    expect(page.breadcrumbs()).toEqual(["section: Home / About us"]);
    expect(page.headings()).toEqual(["section: Section heading"]);
  });

  it("shows the sections once when the page settings have them too", () => {
    const page = mountPage({ header: "Settings heading" }, [BREADCRUMBS, HEADING]);

    expect(page.breadcrumbs()).toEqual(["section: Home / About us"]);
    expect(page.headings()).toEqual(["section: Section heading"]);
  });

  it("replaces only what a section stands for", () => {
    const withBreadcrumbs = mountPage({ header: "Settings heading" }, [BREADCRUMBS]);
    const withHeading = mountPage({ header: "Settings heading" }, [HEADING]);

    expect(withBreadcrumbs.breadcrumbs()).toEqual(["section: Home / About us"]);
    expect(withBreadcrumbs.headings()).toEqual(["settings: Settings heading"]);
    expect(withHeading.breadcrumbs()).toEqual(["settings: Home / About us"]);
    expect(withHeading.headings()).toEqual(["section: Section heading"]);
  });

  it("does not bring the page settings back for a hidden section", () => {
    const page = mountPage({ header: "Settings heading" }, [
      { ...BREADCRUMBS, hidden: true },
      { ...HEADING, hidden: true },
    ]);

    expect(page.breadcrumbs()).toEqual([]);
    expect(page.headings()).toEqual([]);
  });

  it("ends the section's breadcrumbs at the home page for a page without a name", () => {
    expect(mountPage({ hideBreadcrumbs: true }, [BREADCRUMBS], "").breadcrumbs()).toEqual(["section: Home"]);
  });

  it.each([undefined, "", "  "])("shows no heading for the text %j", (text) => {
    expect(mountPage({ hideBreadcrumbs: true }, [{ ...HEADING, text }]).headings()).toEqual([]);
  });
});
