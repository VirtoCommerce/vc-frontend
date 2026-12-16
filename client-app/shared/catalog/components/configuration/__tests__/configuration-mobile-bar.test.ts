import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref } from "vue";
import ConfigurationMobileBar from "../configuration-mobile-bar.vue";
import type { Product } from "@/core/api/graphql/types";
import VcButton from "@/ui-kit/components/molecules/button/vc-button.vue";

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

const mocks = vi.hoisted(() => ({
  hasSections: undefined as unknown as { value: boolean },
}));

vi.mock("@/shared/catalog/composables", () => ({
  useConfigurableProduct: () => ({
    configuration: {
      get value() {
        return mocks.hasSections.value ? [{ id: "section-1" }] : [];
      },
    },
    isRequiredConfigurationComplete: ref(true),
  }),
  useConfigurationStatus: () => ({ requiredLeftCount: ref(0) }),
}));

const ChecklistStub = defineComponent({
  name: "ProductConfigurationChecklist",
  props: { productId: { type: String, required: true } },
  emits: { navigate: (sectionId: string) => typeof sectionId === "string" },
  template: "<button data-test-id=\"checklist-link-stub\" @click=\"$emit('navigate', 'section-1')\" />",
});

const ProductPriceStub = defineComponent({
  name: "ProductPrice",
  props: { compact: Boolean, withBreakdown: Boolean },
  template: "<div />",
});

const product = { id: "configurable-product", price: {} } as unknown as Product;

let mountedWrapper: { unmount: () => void } | undefined;

function mountBar() {
  const wrapper = mount(ConfigurationMobileBar, {
    props: { product },
    attachTo: document.body,
    global: {
      components: { VcButton },
      stubs: {
        VcIcon: true,
        VcTypography: { template: "<h2><slot /></h2>" },
        VcScrollbar: { template: "<div><slot /></div>" },
        ProductPrice: ProductPriceStub,
        ProductConfigurationChecklist: ChecklistStub,
      },
      mocks: { $t: (key: string) => key },
    },
  });
  mountedWrapper = wrapper;
  return wrapper;
}

const DETAILS = '[data-test-id="configuration-details"]';
const DETAILS_BUTTON = '[data-test-id="configuration-details-button"]';
const CLOSE_BUTTON = '[data-test-id="configuration-details-close"]';

async function openDetails(wrapper: ReturnType<typeof mountBar>) {
  await wrapper.get(DETAILS_BUTTON).trigger("click");
  await flushPromises();
}

describe("ConfigurationMobileBar details", () => {
  beforeEach(() => {
    mocks.hasSections = ref(true);
  });

  afterEach(() => {
    mountedWrapper?.unmount();
    mountedWrapper = undefined;
  });

  it("keeps the details folded until Details is pressed", () => {
    const wrapper = mountBar();

    expect(wrapper.find(DETAILS).exists()).toBe(false);
    expect(wrapper.find(DETAILS_BUTTON).exists()).toBe(true);
  });

  it("shows the price without its breakdown while the details are folded", () => {
    const wrapper = mountBar();

    expect(wrapper.getComponent(ProductPriceStub).props("withBreakdown")).toBe(false);
  });

  it("unfolds the checklist and the price breakdown, hides the status row and focuses the close button", async () => {
    const wrapper = mountBar();

    await openDetails(wrapper);

    expect(wrapper.get(DETAILS).findComponent(ChecklistStub).exists()).toBe(true);
    expect(wrapper.getComponent(ProductPriceStub).props("withBreakdown")).toBe(true);
    expect(wrapper.find('[data-test-id="configuration-status"]').exists()).toBe(false);
    expect(wrapper.find(DETAILS_BUTTON).exists()).toBe(false);
    expect(document.activeElement).toBe(wrapper.get(CLOSE_BUTTON).element);
  });

  it("folds the details on the close button and returns focus to Details", async () => {
    const wrapper = mountBar();

    await openDetails(wrapper);
    await wrapper.get(CLOSE_BUTTON).trigger("click");
    await flushPromises();

    expect(wrapper.find(DETAILS).exists()).toBe(false);
    expect(document.activeElement).toBe(wrapper.get(DETAILS_BUTTON).element);
  });

  it("folds the details on Escape inside them", async () => {
    const wrapper = mountBar();

    await openDetails(wrapper);
    await wrapper.get(CLOSE_BUTTON).trigger("keydown", { key: "Escape" });
    await flushPromises();

    expect(wrapper.find(DETAILS).exists()).toBe(false);
    expect(document.activeElement).toBe(wrapper.get(DETAILS_BUTTON).element);
  });

  it("keeps the details open on Escape elsewhere on the page", async () => {
    const wrapper = mountBar();

    await openDetails(wrapper);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();

    expect(wrapper.find(DETAILS).exists()).toBe(true);
  });

  it("folds the details without taking focus when a checklist link leads to a section", async () => {
    const wrapper = mountBar();

    await openDetails(wrapper);
    const link = wrapper.get<HTMLElement>('[data-test-id="checklist-link-stub"]');
    link.element.focus();
    await link.trigger("click");
    await flushPromises();

    expect(wrapper.find(DETAILS).exists()).toBe(false);
    expect(document.activeElement).not.toBe(wrapper.get(DETAILS_BUTTON).element);
  });

  it("shows neither the status nor the details without sections", () => {
    mocks.hasSections = ref(false);
    const wrapper = mountBar();

    expect(wrapper.find(DETAILS_BUTTON).exists()).toBe(false);
    expect(wrapper.find(DETAILS).exists()).toBe(false);
  });
});
