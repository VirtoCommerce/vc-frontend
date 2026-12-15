import { flushPromises, mount } from "@vue/test-utils";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ref } from "vue";
import { useConfigurationSectionNavigation } from "@/shared/catalog/composables/useConfigurationSectionNavigation";
import ProductConfiguration from "../product-configuration.vue";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";
import type { Mock } from "vitest";
import VcTypography from "@/ui-kit/components/molecules/typography/vc-typography.vue";
import VcWidget from "@/ui-kit/components/organisms/widget/vc-widget.vue";

const mocks = vi.hoisted(() => ({
  hiddenSectionIds: new Set<string>(),
  selectSectionValue: vi.fn(),
  selectedConfiguration: undefined as unknown as { value: Record<string, unknown> },
  validationErrors: undefined as unknown as { value: Map<string, string> },
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("vue-router", () => ({
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
}));

vi.mock("@/shared/common", () => ({ SaveChangesModal: {} }));

vi.mock("@/shared/modal", () => ({
  useModal: () => ({ openModal: vi.fn() }),
}));

vi.mock("@/shared/notification", () => ({
  useNotifications: () => ({ info: vi.fn(), error: vi.fn(), clear: vi.fn() }),
}));

// The section navigation event bus stays real: it is the contract between the checklist and this component.
vi.mock("@/shared/catalog/composables", async () => {
  const { ref: createRef } = await import("vue");
  const navigation = await vi.importActual<
    typeof import("@/shared/catalog/composables/useConfigurationSectionNavigation")
  >("@/shared/catalog/composables/useConfigurationSectionNavigation");

  return {
    ...navigation,
    useConfigurableLineItemId: () => ({ configurableLineItemId: createRef(undefined) }),
    useConfigurableProduct: () => ({
      fetchProductConfiguration: vi.fn(),
      selectedConfigurationInput: createRef([]),
      isConfigurationChanged: createRef(false),
      validateSections: vi.fn(),
      changeCartConfiguredItem: vi.fn(),
      isRequiredConfigurationComplete: createRef(false),
      loading: createRef(false),
      updateWithPreselectedValues: vi.fn(),
      isSectionVisible: (sectionId: string) => !mocks.hiddenSectionIds.has(sectionId),
      validationErrors: mocks.validationErrors,
      selectedConfiguration: mocks.selectedConfiguration,
      selectSectionValue: mocks.selectSectionValue,
    }),
  };
});

const SECTION_IDS = ["layers", "filling", "icing"];

function createSection(id: string, options: unknown[] = []) {
  return { id, name: id, type: "Product", isRequired: false, options } as unknown as ConfigurationSectionType;
}

const configuration = SECTION_IDS.map((id) => createSection(id));

let mountedWrapper: { unmount: () => void } | undefined;

function mountConfiguration(sections: ConfigurationSectionType[] = configuration) {
  const wrapper = mount(ProductConfiguration, {
    props: { productId: "configurable-product", configuration: sections },
    attachTo: document.body,
    global: {
      components: { VcWidget, VcTypography },
      stubs: { VcIcon: true, VcShape: true, VcBadge: true, OptionsTiles: true, OptionsList: true },
      mocks: { $t: (key: string) => key },
    },
  });
  mountedWrapper = wrapper;
  return wrapper;
}

function getSection(wrapper: ReturnType<typeof mountConfiguration>, sectionId: string) {
  return wrapper.get(`#product-configuration-section-${sectionId}`);
}

describe("ProductConfiguration sections", () => {
  let scrollIntoView: Mock;

  beforeEach(() => {
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    mocks.hiddenSectionIds = new Set();
    mocks.selectSectionValue.mockClear();
    mocks.selectedConfiguration = ref({});
    mocks.validationErrors = ref(new Map());
  });

  afterEach(() => {
    vi.useRealTimers();
    // Unmount so the previous test's navigation listener does not react to the next test's requests
    mountedWrapper?.unmount();
    mountedWrapper = undefined;
    document.body.innerHTML = "";
  });

  it("shows every section open and numbered in page order", () => {
    const wrapper = mountConfiguration();

    expect(wrapper.findAll('[data-test-id="section-number"]').map((number) => number.text())).toEqual(["1", "2", "3"]);
    expect(SECTION_IDS.every((sectionId) => getSection(wrapper, sectionId).isVisible())).toBe(true);
  });

  it("leaves out a section hidden by its dependency and renumbers the rest", () => {
    mocks.hiddenSectionIds = new Set(["filling"]);

    const wrapper = mountConfiguration();

    expect(wrapper.find("#product-configuration-section-filling").exists()).toBe(false);
    expect(wrapper.findAll('[data-test-id="section-title"]').map((title) => title.text())).toEqual(["layers", "icing"]);
    expect(wrapper.findAll('[data-test-id="section-number"]').map((number) => number.text())).toEqual(["1", "2"]);
  });

  it("shows the options of a short section as tiles and of a long one as a list", () => {
    const options = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ id: `o${index}`, product: { id: `p${index}` } }));

    const wrapper = mountConfiguration([createSection("short", options(9)), createSection("long", options(10))]);

    expect(getSection(wrapper, "short").find("options-tiles-stub").exists()).toBe(true);
    expect(getSection(wrapper, "short").find("options-list-stub").exists()).toBe(false);
    expect(getSection(wrapper, "long").find("options-list-stub").exists()).toBe(true);
    expect(getSection(wrapper, "long").find("options-tiles-stub").exists()).toBe(false);
  });

  it("shows the options count in the head of a long section only", () => {
    const options = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ id: `o${index}`, product: { id: `p${index}` } }));

    const wrapper = mountConfiguration([createSection("short", options(9)), createSection("long", options(12))]);

    expect(getSection(wrapper, "short").find('[data-test-id="section-options-count"]').exists()).toBe(false);
    expect(getSection(wrapper, "long").find('[data-test-id="section-options-count"]').exists()).toBe(true);
  });

  it("counts only the options that have a product", () => {
    const options = [
      ...Array.from({ length: 9 }, (_, index) => ({ id: `o${index}`, product: { id: `p${index}` } })),
      { id: "o9", product: null },
    ];

    const section = getSection(mountConfiguration([createSection("mixed", options)]), "mixed");

    expect(section.find("options-tiles-stub").exists()).toBe(true);
    expect(section.find('[data-test-id="section-options-count"]').exists()).toBe(false);
  });

  it("selects the chosen product with its fixed quantity", () => {
    const section = createSection("layers", [{ id: "o1", quantity: 2, product: { id: "p1" } }]);
    const wrapper = mountConfiguration([section]);

    wrapper.getComponent({ name: "OptionsTiles" }).vm.$emit("select", "p1");

    expect(mocks.selectSectionValue).toHaveBeenCalledWith({
      sectionId: "layers",
      productId: "p1",
      quantity: 2,
      type: "Product",
    });
  });

  it("clears the section when None is chosen", () => {
    const wrapper = mountConfiguration([createSection("layers")]);

    wrapper.getComponent({ name: "OptionsTiles" }).vm.$emit("select", undefined);

    expect(mocks.selectSectionValue).toHaveBeenCalledWith({ sectionId: "layers", type: "Product" });
  });

  it("shows the validation error of a section", () => {
    mocks.validationErrors = ref(new Map([["filling", "Section is required"]]));

    const wrapper = mountConfiguration();

    expect(getSection(wrapper, "filling").get('[data-test-id="section-error"]').text()).toBe("Section is required");
    expect(getSection(wrapper, "layers").find('[data-test-id="section-error"]').exists()).toBe(false);
  });

  it("reveals a section on navigation request: scrolls to it, highlights it and focuses it", async () => {
    const wrapper = mountConfiguration();

    useConfigurationSectionNavigation().navigateToSection("icing");
    await flushPromises();

    expect(scrollIntoView.mock.contexts).toEqual([getSection(wrapper, "icing").element]);
    expect(document.activeElement).toBe(getSection(wrapper, "icing").element);
    expect(getSection(wrapper, "icing").classes()).toContain("configuration-section--highlighted");
    expect(getSection(wrapper, "layers").classes()).not.toContain("configuration-section--highlighted");
  });

  it("stops highlighting the section after a moment", async () => {
    vi.useFakeTimers();
    const wrapper = mountConfiguration();

    useConfigurationSectionNavigation().navigateToSection("icing");
    await flushPromises();
    await vi.advanceTimersByTimeAsync(1700);

    expect(getSection(wrapper, "icing").classes()).not.toContain("configuration-section--highlighted");
  });

  it("ignores a request for a section that is not rendered", async () => {
    mountConfiguration();

    useConfigurationSectionNavigation().navigateToSection("missing");
    await flushPromises();

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("stops listening to navigation requests after unmount", async () => {
    mountConfiguration().unmount();
    const wrapper = mountConfiguration();

    useConfigurationSectionNavigation().navigateToSection("icing");
    await flushPromises();

    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(getSection(wrapper, "icing").classes()).toContain("configuration-section--highlighted");
  });
});
