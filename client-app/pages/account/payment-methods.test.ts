import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getCardPaymentMethods,
  getSavedPaymentMethods,
  removeSavedPaymentMethod,
  setDefaultSavedPaymentMethod,
} from "@/core/api/graphql";
import PaymentMethodsPage from "./payment-methods.vue";

vi.mock("@/core/api/graphql", () => ({
  getSavedPaymentMethods: vi.fn(),
  getCardPaymentMethods: vi.fn(),
  removeSavedPaymentMethod: vi.fn(),
  setDefaultSavedPaymentMethod: vi.fn(),
}));

vi.mock("@/shared/payment/components/add-card-authorize-net.vue", () => ({
  default: {
    name: "AddCardAuthorizeNet",
    props: ["method", "setDefault"],
    emits: ["added"],
    template: "<form><slot /></form>",
  },
}));

vi.mock("@/core/composables", () => ({ usePageHead: vi.fn() }));

vi.mock("@/core/utilities", () => ({ Logger: { error: vi.fn(), warn: vi.fn() } }));

vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ success: vi.fn(), error: vi.fn() }) }));

const modal = vi.hoisted(() => ({ open: vi.fn(), close: vi.fn() }));

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: modal.open }) }));

const registry = vi.hoisted(() => ({ registered: { value: [] as string[] } }));

vi.mock("@/shared/common/composables/extensionRegistry/useExtensionRegistry", async () => {
  const { ref } = await import("vue");
  registry.registered = ref<string[]>([]);
  return {
    useExtensionRegistry: () => ({
      canRender: (_category: string, name: string) => registry.registered.value.includes(name),
    }),
  };
});

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

enableAutoUnmount(afterEach);

function mountPage() {
  return mount(PaymentMethodsPage, {
    attachTo: document.body,
    global: {
      mocks: { $t: (key: string) => key },
      stubs: {
        VcTypography: { template: "<h1><slot /></h1>" },
        VcWidget: { template: "<section><slot name='default-container' /><slot /></section>" },
        VcAlert: { template: "<div role='alert'><slot /><slot name='actions' /></div>" },
        VcButton: { props: ["disabled"], template: "<button type='button' :disabled='disabled'><slot /></button>" },
        VcIcon: true,
        VcBadge: true,
        VcEmptyView: { props: ["text"], template: "<p>{{ text }}</p>" },
        VcLoaderWithText: true,
        VcCheckbox: { name: "VcCheckbox", props: ["modelValue"], emits: ["update:modelValue"], template: "<i />" },
        VcRadioButton: true,
        ExtensionPoint: { name: "ExtensionPoint", props: ["category", "name"], template: "<div />" },
      },
    },
  });
}

describe("payment methods page", () => {
  beforeEach(() => {
    vi.mocked(getCardPaymentMethods).mockResolvedValue([]);
    modal.open.mockReturnValue(modal.close);
  });

  afterEach(() => {
    vi.clearAllMocks();
    registry.registered.value = [];
  });

  it("shows a plugin's card form that registers after the card payment methods have loaded", async () => {
    vi.mocked(getSavedPaymentMethods).mockResolvedValue([]);
    vi.mocked(getCardPaymentMethods).mockResolvedValue([
      { paymentMethodCode: "PluginCard", name: "Plugin card" },
    ] as Awaited<ReturnType<typeof getCardPaymentMethods>>);

    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.findComponent({ name: "ExtensionPoint" }).exists()).toBe(false);

    registry.registered.value = ["PluginCard"];
    await flushPromises();

    expect(wrapper.findComponent({ name: "ExtensionPoint" }).props()).toMatchObject({
      category: "addCardForm",
      name: "PluginCard",
    });
  });

  it("shows an error with a retry instead of the empty view when the cards fail to load", async () => {
    vi.mocked(getSavedPaymentMethods).mockRejectedValue(new Error("network"));

    const wrapper = mountPage();
    await flushPromises();

    expect(wrapper.find('[data-test-id="payment-methods-load-error-section"]').text()).toContain(
      "shared.payment.saved_cards.load_failed",
    );
    expect(wrapper.text()).not.toContain("shared.payment.saved_cards.empty");

    vi.mocked(getSavedPaymentMethods).mockResolvedValue([]);
    await wrapper.find('[data-test-id="payment-methods-retry-button"]').trigger("click");
    await flushPromises();

    expect(getSavedPaymentMethods).toHaveBeenCalledTimes(2);
    // The page shows the failure itself, so no global toast on top of it.
    expect(getSavedPaymentMethods).toHaveBeenNthCalledWith(1, { suppressErrorNotifications: true });
    expect(getSavedPaymentMethods).toHaveBeenNthCalledWith(2, { suppressErrorNotifications: true });
    expect(wrapper.find('[data-test-id="payment-methods-load-error-section"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("shared.payment.saved_cards.empty");
  });

  it("shows an error with a retry in place of the add-card form when the card forms fail to load", async () => {
    vi.mocked(getSavedPaymentMethods).mockResolvedValue([]);
    vi.mocked(getCardPaymentMethods).mockRejectedValue(new Error("network"));

    const wrapper = mountPage();
    await flushPromises();

    expect(wrapper.find('[data-test-id="payment-methods-forms-error-section"]').text()).toContain(
      "shared.payment.saved_cards.forms_load_failed",
    );

    await wrapper.find('[data-test-id="payment-methods-forms-retry-button"]').trigger("click");
    await flushPromises();

    expect(getCardPaymentMethods).toHaveBeenCalledTimes(2);
    expect(getCardPaymentMethods).toHaveBeenNthCalledWith(1, { suppressErrorNotifications: true });
    expect(getCardPaymentMethods).toHaveBeenNthCalledWith(2, { suppressErrorNotifications: true });
  });

  describe("card actions", () => {
    const cards = [
      { id: "card-1", last4: "1111", status: "Active", isDefault: true },
      { id: "card-2", last4: "2222", status: "Active" },
      { id: "card-3", last4: "3333", status: "Active" },
    ] as Awaited<ReturnType<typeof getSavedPaymentMethods>>;

    it("blocks the actions of every card while one is being made the default", async () => {
      vi.mocked(getSavedPaymentMethods).mockResolvedValue(cards);
      let finish!: () => void;
      vi.mocked(setDefaultSavedPaymentMethod).mockReturnValue(
        new Promise((resolve) => (finish = () => resolve(true as never))),
      );
      const wrapper = mountPage();
      await flushPromises();
      const buttons = () =>
        wrapper.findAll<HTMLButtonElement>('[data-test-id^="saved-card-"][data-test-id$="-button"]');
      expect(buttons().some((x) => x.element.disabled)).toBe(false);

      await wrapper.find('[data-test-id="saved-card-card-2-default-button"]').trigger("click");
      expect(buttons().every((x) => x.element.disabled)).toBe(true);

      finish();
      await flushPromises();
      expect(buttons().some((x) => x.element.disabled)).toBe(false);
    });

    it("removes the card its dialog was opened for, then closes that dialog", async () => {
      vi.mocked(getSavedPaymentMethods).mockResolvedValue(cards);
      const wrapper = mountPage();
      await flushPromises();

      await wrapper.find('[data-test-id="saved-card-card-2-remove-button"]').trigger("click");
      expect(removeSavedPaymentMethod).not.toHaveBeenCalled();
      await modal.open.mock.calls[0][0].props.onConfirm();

      expect(removeSavedPaymentMethod).toHaveBeenCalledWith({ id: "card-2" });
      expect(modal.close).toHaveBeenCalledOnce();
    });

    it("leaves the error of the reload after an action to the page", async () => {
      vi.mocked(getSavedPaymentMethods).mockResolvedValue(cards);
      vi.mocked(setDefaultSavedPaymentMethod).mockResolvedValue(true as never);
      const wrapper = mountPage();
      await flushPromises();

      await wrapper.find('[data-test-id="saved-card-card-2-default-button"]').trigger("click");
      await flushPromises();
      await wrapper.find('[data-test-id="saved-card-card-2-remove-button"]').trigger("click");
      await modal.open.mock.calls[0][0].props.onConfirm();

      expect(vi.mocked(getSavedPaymentMethods).mock.calls).toEqual(
        Array.from({ length: 3 }, () => [{ suppressErrorNotifications: true }]),
      );
    });

    const section = (id: string) => `[data-test-id="saved-card-${id}-section"]`;

    it("keeps focus on the card that became the default, whose pressed button is gone", async () => {
      vi.mocked(getSavedPaymentMethods)
        .mockResolvedValueOnce(cards)
        .mockResolvedValue(cards.map((x) => ({ ...x, isDefault: x.id === "card-2" })));
      vi.mocked(setDefaultSavedPaymentMethod).mockResolvedValue(true as never);
      const wrapper = mountPage();
      await flushPromises();
      const button = wrapper.find<HTMLButtonElement>('[data-test-id="saved-card-card-2-default-button"]');
      button.element.focus();

      await button.trigger("click");
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find(section("card-2")).element);
    });

    it.each([
      { removed: "card-2", focused: "card-3" },
      { removed: "card-3", focused: "card-2" },
    ])("moves focus to the card next to the removed $removed", async ({ removed, focused }) => {
      vi.mocked(getSavedPaymentMethods)
        .mockResolvedValueOnce(cards)
        .mockResolvedValue(cards.filter((x) => x.id !== removed));
      const wrapper = mountPage();
      await flushPromises();

      await wrapper.find(`[data-test-id="saved-card-${removed}-remove-button"]`).trigger("click");
      await modal.open.mock.calls[0][0].props.onConfirm();

      expect(document.activeElement).toBe(wrapper.find(section(focused)).element);
    });

    it("moves focus to the heading when the last card is removed", async () => {
      vi.mocked(getSavedPaymentMethods).mockResolvedValueOnce([cards[0]]).mockResolvedValue([]);
      const wrapper = mountPage();
      await flushPromises();

      await wrapper.find('[data-test-id="saved-card-card-1-remove-button"]').trigger("click");
      await modal.open.mock.calls[0][0].props.onConfirm();

      expect(document.activeElement).toBe(wrapper.find("h1").element);
    });

    it("leaves focus to the dialog when the removal fails", async () => {
      vi.mocked(getSavedPaymentMethods).mockResolvedValue(cards);
      vi.mocked(removeSavedPaymentMethod).mockRejectedValueOnce(new Error("in use"));
      const wrapper = mountPage();
      await flushPromises();

      await wrapper.find('[data-test-id="saved-card-card-2-remove-button"]').trigger("click");
      await modal.open.mock.calls[0][0].props.onConfirm();

      expect(modal.close).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(document.body);
    });
  });

  describe("adding a card", () => {
    const added = { id: "card-2", last4: "2222", status: "Active" };

    async function mountWithForm() {
      vi.mocked(getCardPaymentMethods).mockResolvedValue([
        { paymentMethodCode: "AuthorizeNetPaymentMethod", name: "Card" },
      ] as Awaited<ReturnType<typeof getCardPaymentMethods>>);
      vi.mocked(getSavedPaymentMethods)
        .mockResolvedValueOnce([{ ...added, id: "card-1" }] as Awaited<ReturnType<typeof getSavedPaymentMethods>>)
        .mockResolvedValue([{ ...added, id: "card-1" }, added] as Awaited<ReturnType<typeof getSavedPaymentMethods>>);
      const wrapper = mountPage();
      await flushPromises();
      return { wrapper, form: wrapper.findComponent({ name: "AddCardAuthorizeNet" }) };
    }

    it("does not make the next card the default too", async () => {
      const { wrapper, form } = await mountWithForm();
      await wrapper.findComponent({ name: "VcCheckbox" }).vm.$emit("update:modelValue", true);
      await flushPromises();
      expect(form.props("setDefault")).toBe(true);

      form.vm.$emit("added");
      await flushPromises();

      expect(form.props("setDefault")).toBe(false);
    });

    it("moves focus to the new card only when the form lost it", async () => {
      const { wrapper, form } = await mountWithForm();
      const retained = document.createElement("button");
      document.body.append(retained);
      retained.focus();

      form.vm.$emit("added");
      await flushPromises();
      expect(document.activeElement).toBe(retained);

      retained.remove();
      vi.mocked(getSavedPaymentMethods).mockResolvedValue([added, { ...added, id: "card-3" }] as Awaited<
        ReturnType<typeof getSavedPaymentMethods>
      >);
      form.vm.$emit("added");
      await flushPromises();
      expect(document.activeElement).toBe(wrapper.find('[data-test-id="saved-card-card-3-section"]').element);
    });
  });
});
