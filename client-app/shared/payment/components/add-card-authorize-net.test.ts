import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { addSavedPaymentMethod } from "@/core/api/graphql";
import AddCardAuthorizeNet from "./add-card-authorize-net.vue";

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock("@/core/api/graphql", () => ({ addSavedPaymentMethod: vi.fn() }));
vi.mock("@/core/globals", () => ({ globals: { storeId: "store-1" } }));
vi.mock("@/core/utilities", () => ({ Logger: { error: vi.fn() } }));
vi.mock("@/shared/account/composables", () => ({
  useCustomerAddresses: () => ({ addresses: ref([{ line1: "1 Main St", postalCode: "98004", isDefault: true }]) }),
}));
vi.mock("@/shared/payment/composables/useAuthorizeNet", () => ({
  useAuthorizeNet: () => ({
    loadAcceptJS: () => Promise.resolve(),
    dispatchData: (_: unknown, callback: (response: unknown) => void) =>
      callback({
        messages: { resultCode: "Ok", message: [] },
        opaqueData: { dataDescriptor: "d", dataValue: "nonce" },
      }),
  }),
}));
vi.mock("@/shared/payment/components/bank-card-form.vue", () => ({
  default: {
    emits: ["update:valid"],
    mounted(this: { $emit: (event: string, value: boolean) => void }) {
      this.$emit("update:valid", true);
    },
    template: "<div />",
  },
}));

async function submitCard() {
  const wrapper = mount(AddCardAuthorizeNet, {
    props: {
      setDefault: false,
      method: {
        paymentMethodCode: "AuthorizeNetPaymentMethod",
        name: "Card",
        publicParameters: ["acceptJsPath", "apiLogin", "clientKey"].map((key) => ({ key, value: key })),
      },
    },
    global: {
      mocks: { $t: (key: string) => key },
      stubs: { VcAlert: { template: "<div><slot /></div>" }, VcButton: true, VcInput: true, VcLoaderWithText: true },
    },
  });
  await flushPromises();
  await wrapper.find("form").trigger("submit");
  await flushPromises();
  return wrapper;
}

describe("add-card-authorize-net", () => {
  beforeEach(() => {
    vi.mocked(addSavedPaymentMethod).mockReset();
  });

  it("reports the card as added when it is saved", async () => {
    vi.mocked(addSavedPaymentMethod).mockResolvedValue({ isSuccess: true, requiresAction: false });

    const wrapper = await submitCard();

    expect(wrapper.emitted("added")).toHaveLength(1);
    expect(wrapper.find("[role=alert]").exists()).toBe(false);
  });

  it.each([
    ["SAVED_PAYMENT_METHOD_DECLINED", false, "declined"],
    ["AUTHENTICATION_REQUIRED", true, "authentication_required"],
  ])("says why the card is not saved: %s", async (errorCode, requiresAction, key) => {
    vi.mocked(addSavedPaymentMethod).mockResolvedValue({ isSuccess: false, errorCode, requiresAction });

    const wrapper = await submitCard();

    expect(wrapper.emitted("added")).toBeUndefined();
    expect(wrapper.find("[role=alert]").text()).toBe(`shared.payment.saved_cards.errors.${key}`);
  });

  it("shows the general text when the request itself failed", async () => {
    vi.mocked(addSavedPaymentMethod).mockRejectedValue(new Error("network"));

    const wrapper = await submitCard();

    expect(wrapper.emitted("added")).toBeUndefined();
    expect(wrapper.find("[role=alert]").text()).toBe("shared.payment.saved_cards.error");
  });
});
