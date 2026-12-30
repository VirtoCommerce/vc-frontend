import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import OrderPaymentResult from "./order-payment-result.vue";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { VueWrapper } from "@vue/test-utils";
import VcTypography from "@/ui-kit/components/molecules/typography/vc-typography.vue";

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getModuleSettings: () => ({}) }),
}));

const order = {
  id: "order-1",
  number: "CO-1",
  createdDate: "2026-12-25",
  statusDisplayValue: "New",
} as CustomerOrderType;

const tryAgainKey = "pages.account.order_payment.try_again_button";

const VcButton = defineComponent({
  name: "VcButton",
  template: "<button type='button'><slot /></button>",
});

let wrapper: VueWrapper | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

function mountResult(success: boolean): VueWrapper {
  wrapper = mount(OrderPaymentResult, {
    props: { order, success },
    attachTo: document.body,
    global: {
      components: { VcTypography },
      stubs: { VcEmptyPage: { template: "<div><slot /></div>" }, VcButton },
      mocks: { $t: (key: string) => key, $d: (value: string) => value },
    },
  });

  return wrapper;
}

function findTryAgain(result: VueWrapper) {
  return result.findAllComponents(VcButton).find((button) => button.text() === tryAgainKey);
}

describe("OrderPaymentResult", () => {
  it.each([true, false])("moves focus to the result heading at mount (success: %s)", (success) => {
    const heading = mountResult(success).get("h1").element;

    expect(heading.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement).toBe(heading);
  });

  it.each([
    { success: true, outcome: "success" },
    { success: false, outcome: "failure" },
  ])("shows the $outcome title and text", ({ success, outcome }) => {
    const result = mountResult(success);

    expect(result.get("h1").text()).toBe(`pages.account.order_payment.${outcome}.title`);
    expect(result.get("p").text()).toBe(`pages.account.order_payment.${outcome}.text`);
  });

  it("lets a failed payment be tried again", async () => {
    const result = mountResult(false);
    const tryAgain = findTryAgain(result);

    expect(tryAgain).toBeDefined();
    await tryAgain?.trigger("click");

    expect(result.emitted("tryAgain")).toHaveLength(1);
  });

  it("offers no retry after a successful payment", () => {
    expect(findTryAgain(mountResult(true))).toBeUndefined();
  });
});
