import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import OrderPaymentResult from "./order-payment-result.vue";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { VueWrapper } from "@vue/test-utils";
import VcTypography from "@/ui-kit/components/molecules/typography/vc-typography.vue";

const order = {
  id: "order-1",
  number: "CO-1",
  createdDate: "2026-12-25",
  statusDisplayValue: "New",
} as CustomerOrderType;

let wrapper: VueWrapper | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("OrderPaymentResult", () => {
  it.each([true, false])("moves focus to the result heading when it replaces the form (success: %s)", (success) => {
    wrapper = mount(OrderPaymentResult, {
      props: { order, success },
      attachTo: document.body,
      global: {
        components: { VcTypography },
        stubs: { VcEmptyPage: { template: "<div><slot /></div>" }, VcButton: true },
        mocks: { $t: (key: string) => key, $d: (value: string) => value },
      },
    });

    const heading = wrapper.get("h1").element;

    expect(heading.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement).toBe(heading);
  });
});
