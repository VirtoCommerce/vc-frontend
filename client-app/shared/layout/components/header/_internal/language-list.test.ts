import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { VcMenuItem, VcMenuList } from "@/ui-kit/components/molecules";
import { getFlagIconUrl } from "@/ui-kit/utilities";
import LanguageList from "./language-list.vue";

const state = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return {
    currentLanguage: ref({ cultureName: "en-US" }),
    supportedLanguages: ref([
      { cultureName: "en-US", twoLetterLanguageName: "en", nativeName: "English (United States)" },
      { cultureName: "de-DE", twoLetterLanguageName: "de", nativeName: "Deutsch (Deutschland)" },
    ]),
    selectLanguage: vi.fn(),
  };
});

// The real flag and name helpers; the language state and the switch are the test's.
vi.mock("@/shared/layout/composables/useLanguageSwitch", async (importOriginal) => {
  const { getCountryCode, getLanguageName } =
    await importOriginal<typeof import("@/shared/layout/composables/useLanguageSwitch")>();

  return {
    useLanguageSwitch: () => ({
      currentLanguage: state.currentLanguage,
      supportedLanguages: state.supportedLanguages,
      selectLanguage: state.selectLanguage,
      getCountryCode,
      getLanguageName,
    }),
  };
});

enableAutoUnmount(afterEach);

async function mountList() {
  const wrapper = mount(LanguageList, {
    attachTo: document.body,
    attrs: { "aria-labelledby": "language-heading" },
    global: {
      components: { VcMenuItem, VcMenuList },
      stubs: { VcScrollbar: { template: "<div><slot /></div>" }, VcImage: true },
    },
  });
  // The options join the listbox once they are in the DOM.
  await nextTick();
  return wrapper;
}

function option(wrapper: Awaited<ReturnType<typeof mountList>>, cultureName: string) {
  return wrapper.get(`[data-culture-name="${cultureName}"] [role="option"]`);
}

beforeEach(() => {
  state.currentLanguage.value = { cultureName: "en-US" };
  state.selectLanguage.mockReset();
});

describe("LanguageList", () => {
  it("is a listbox named by the heading its parent gives", async () => {
    const listbox = (await mountList()).get('[role="listbox"]');

    expect(listbox.attributes("aria-labelledby")).toBe("language-heading");
    expect(listbox.attributes("data-test-id")).toBe("preferences-menu-languages");
  });

  it("marks the current language as the selected option", async () => {
    const wrapper = await mountList();

    expect(["en-US", "de-DE"].map((name) => option(wrapper, name).attributes("aria-selected"))).toEqual([
      "true",
      "false",
    ]);
  });

  it("is one tab stop: the current language", async () => {
    state.currentLanguage.value = { cultureName: "de-DE" };
    const wrapper = await mountList();

    expect(["en-US", "de-DE"].map((name) => option(wrapper, name).attributes("tabindex"))).toEqual(["-1", "0"]);
  });

  it("shows each language's flag and its name without the region", async () => {
    const wrapper = await mountList();
    const row = (name: string) => ({
      flag: option(wrapper, name).get("vc-image-stub").attributes("src"),
      name: option(wrapper, name).text(),
    });

    expect(["en-US", "de-DE"].map(row)).toEqual([
      { flag: getFlagIconUrl("us"), name: "English" },
      { flag: getFlagIconUrl("de"), name: "Deutsch" },
    ]);
  });

  it("keeps the flag decorative: the row text alone names the option", async () => {
    const wrapper = await mountList();

    expect(["en-US", "de-DE"].map((name) => option(wrapper, name).get("vc-image-stub").attributes("alt"))).toEqual([
      "",
      "",
    ]);
  });

  it("starts the switch and reports the choice", async () => {
    const wrapper = await mountList();

    await option(wrapper, "de-DE").trigger("click");

    expect(state.selectLanguage).toHaveBeenCalledWith("de-DE");
    expect(wrapper.emitted("select")).toHaveLength(1);
  });
});
