import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import CheckoutChecklist from "./checkout-checklist.vue";
import type { CheckoutChecklistItemType } from "@/shared/checkout/composables/useCheckoutChecklist";

const mocks = vi.hoisted(() => ({
  items: { value: [] as unknown[] },
  showFocusZone: vi.fn(),
}));

function translate(key: string, params?: Record<string, unknown>): string {
  return params ? `${key} ${JSON.stringify(params)}` : key;
}

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: translate }) }));
vi.mock("@/ui-kit/utilities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui-kit/utilities")>()),
  showFocusZone: mocks.showFocusZone,
}));
vi.mock("@/shared/checkout/composables/useCheckoutChecklist", () => ({
  useCheckoutChecklist: () => ({ items: mocks.items }),
}));

const ADDRESS: CheckoutChecklistItemType = { name: "shippingAddress", targetId: "address" };
const PAYMENT: CheckoutChecklistItemType = { name: "paymentMethod", targetId: "payment" };
const ISSUES: CheckoutChecklistItemType = { name: "itemIssues", targetId: "errors" };

function mountChecklist(items: CheckoutChecklistItemType[], compact = false) {
  mocks.items = ref(items);

  return mount(CheckoutChecklist, {
    props: { compact },
    global: { stubs: { VcIcon: true }, mocks: { $t: translate } },
  });
}

describe("CheckoutChecklist", () => {
  beforeEach(() => {
    mocks.showFocusZone.mockClear();
    document.body.innerHTML = '<div id="address"></div><div id="errors" tabindex="-1"></div>';
  });

  it("renders nothing when nothing is missing", () => {
    expect(mountChecklist([]).find('[data-test-id="checkout-checklist"]').exists()).toBe(false);
  });

  it("lists every missing item with a link to its field", () => {
    const wrapper = mountChecklist([ADDRESS, PAYMENT]);

    expect(wrapper.findAll("li")).toHaveLength(2);
    expect(wrapper.find('[data-test-id="checkout-checklist-shipping-address-link"]').attributes("href")).toBe(
      "#address",
    );
    expect(wrapper.find('[data-test-id="checkout-checklist-payment-method-link"]').attributes("href")).toBe("#payment");
  });

  it("highlights the field on click and focuses its first visible control", async () => {
    const address = document.getElementById("address") as HTMLElement;
    address.innerHTML = "<button>hidden</button><button>shown</button>";
    const [hidden, shown] = address.querySelectorAll("button");
    hidden.checkVisibility = () => false;

    await mountChecklist([ADDRESS]).find("a").trigger("click");

    expect(mocks.showFocusZone).toHaveBeenCalledWith(address, { focusElement: shown });
  });

  it("focuses the target itself when it is focusable", async () => {
    const errors = document.getElementById("errors");

    await mountChecklist([ISSUES]).find("a").trigger("click");

    expect(mocks.showFocusZone).toHaveBeenCalledWith(errors, { focusElement: errors });
  });

  it("shows the first item and the number of the others in the compact form", () => {
    const wrapper = mountChecklist([ADDRESS, PAYMENT, ISSUES], true);
    const label = wrapper.find('[data-test-id="checkout-checklist-label"]').text();

    expect(wrapper.findAll("a")).toHaveLength(1);
    expect(label).toContain("shared.checkout.checklist.label_and_more");
    expect(label).toContain('"count":2');
  });

  it("shows only the item when it is the last one in the compact form", () => {
    const label = mountChecklist([ADDRESS], true).find('[data-test-id="checkout-checklist-label"]').text();

    expect(label).toBe("shared.checkout.shipping_details_section.labels.shipping_address");
  });
});
