import { cleanup, render, waitFor } from "@testing-library/vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import {
  authorizePayment,
  getOrderCardSavingRequired,
  initializeCartPayment,
  initializePayment,
} from "@/core/api/graphql";
import { useCardSavingRequirement } from "../composables/useCardSavingRequirement";
import { usePayment } from "../composables/usePayment";
import PaymentProcessingAuthorizeNet from "./payment-processing-authorize-net.vue";
import type { CartType, CustomerOrderType, PaymentType } from "@/core/api/graphql/types";
import type { PropType } from "vue";
import "@testing-library/jest-dom/vitest";

const mocks = vi.hoisted(() => ({
  savedCards: [] as { id: string; isDefault?: boolean }[],
  loadAcceptJS: vi.fn(),
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("@/core/api/graphql", () => ({
  authorizePayment: vi.fn(),
  getOrderCardSavingRequired: vi.fn(),
  initializeCartPayment: vi.fn(),
  initializePayment: vi.fn(),
}));

vi.mock("@/core/composables/useAnalytics", () => ({
  useAnalytics: () => ({ analytics: vi.fn() }),
}));

vi.mock("@/shared/account/composables/useUser", async () => {
  const { ref: vueRef } = await import("vue");
  return { useUser: () => ({ isAuthenticated: vueRef(true) }) };
});

vi.mock("../composables/useSavedPaymentMethods", () => ({
  useSavedPaymentMethods: () => ({ fetch: vi.fn().mockResolvedValue(undefined), methodsFor: () => mocks.savedCards }),
}));

// Accept.js: loads at once and exchanges any card for the same nonce.
vi.mock("@/shared/payment/composables/useAuthorizeNet", async () => {
  const graphql = await import("@/core/api/graphql");
  return {
    useAuthorizeNet: () => ({
      loadAcceptJS: mocks.loadAcceptJS,
      tokenize: () => Promise.resolve({ dataDescriptor: "COMMON.ACCEPT.INAPP.PAYMENT", dataValue: "nonce" }),
      sendOpaqueData: (payload: {
        orderId: string;
        paymentId: string;
        opaqueData: { dataDescriptor: string; dataValue: string };
        additionalParameters: { key: string; value: string }[];
      }) =>
        graphql.authorizePayment({
          orderId: payload.orderId,
          paymentId: payload.paymentId,
          parameters: [
            { key: "dataValue", value: payload.opaqueData.dataValue },
            { key: "dataDescriptor", value: payload.opaqueData.dataDescriptor },
            ...payload.additionalParameters,
          ],
        }),
    }),
  };
});

// The card fields are their own component: here they report a valid card at once.
const BankCardFormStub = defineComponent({
  emits: { "update:valid": (value: boolean) => typeof value === "boolean" },

  setup(_props, { emit }) {
    emit("update:valid", true);
    return () => h("div");
  },
});

const VcCheckboxStub = defineComponent({
  props: { modelValue: Boolean, disabled: Boolean, testId: { type: String, default: undefined } },
  emits: { "update:modelValue": (value: boolean) => typeof value === "boolean" },

  setup(props, { slots, emit }) {
    return () =>
      h("label", [
        h("input", {
          type: "checkbox",
          checked: props.modelValue,
          disabled: props.disabled,
          "data-test-id": props.testId,
          onChange: (event: Event) => emit("update:modelValue", (event.target as HTMLInputElement).checked),
        }),
        slots.default?.(),
      ]);
  },
});

const SavedCardPickerStub = defineComponent({
  name: "SavedCardPicker",

  props: {
    modelValue: { type: String, required: true },
    newCardValue: { type: String, required: true },
    methods: { type: Array as PropType<{ id: string }[]>, required: true },
  },

  emits: { "update:modelValue": (value: string) => typeof value === "string" },

  setup(props, { emit }) {
    return () =>
      [...props.methods.map(({ id }) => id), props.newCardValue].map((id) =>
        h(
          "button",
          { type: "button", "aria-pressed": props.modelValue === id, onClick: () => emit("update:modelValue", id) },
          id,
        ),
      );
  },
});

const cart = { id: "cart-1" } as CartType;
const payment = { id: "payment-1" } as PaymentType;
const order = { id: "order-1", shoppingCartId: "cart-1", inPayments: [{ id: "order-payment-1" }] } as CustomerOrderType;

function renderForm(props: { cart?: CartType; payment?: PaymentType; order?: CustomerOrderType } = { cart, payment }) {
  return render(PaymentProcessingAuthorizeNet, {
    props: { ...props, hidePaymentButton: true },
    global: {
      stubs: {
        BankCardForm: BankCardFormStub,
        CardLabels: true,
        PaymentPolicies: true,
        SavedCardPicker: SavedCardPickerStub,
        VcCheckbox: VcCheckboxStub,
        VcButton: true,
        VcLoaderWithText: true,
      },
      mocks: { $t: (key: string) => key },
    },
  });
}

describe("PaymentProcessingAuthorizeNet", () => {
  // called as methods: a bare `require(...)` reads as a CommonJS import to the dependency check
  const cardSaving = useCardSavingRequirement();

  beforeEach(() => {
    sessionStorage.clear();
    mocks.savedCards = [];
    mocks.loadAcceptJS.mockResolvedValue(undefined);
    const initialized = {
      isSuccess: true,
      paymentActionType: "PreparedForm",
      publicParameters: [
        { key: "acceptJsPath", value: "https://example.test/accept.js" },
        { key: "apiLogin", value: "login" },
        { key: "clientKey", value: "key" },
      ],
    };
    vi.mocked(initializeCartPayment).mockResolvedValue(initialized);
    vi.mocked(initializePayment).mockResolvedValue(initialized);
    vi.mocked(authorizePayment).mockResolvedValue({ isSuccess: true, requiresAction: false });
    vi.mocked(getOrderCardSavingRequired).mockResolvedValue(false);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  // Single-page checkout: the card form is shown first, the subscription terms are accepted below it afterwards.
  it("follows a card-saving requirement given after the form is shown", async () => {
    const { container, findByText, queryByText } = renderForm();
    const checkbox = () => container.querySelector<HTMLInputElement>('[data-test-id="authorize-net-save-card-input"]');

    await waitFor(() => expect(checkbox()).not.toBeNull());
    expect(checkbox()).not.toBeChecked();
    expect(checkbox()).toBeEnabled();
    expect(queryByText("shared.payment.saved_cards.save_card_required")).toBeNull();

    cardSaving.require("consent-1", cart.id);
    await nextTick();

    expect(await findByText("shared.payment.saved_cards.save_card_required")).toBeInTheDocument();
    expect(checkbox()).toBeChecked();
    expect(checkbox()).toBeDisabled();

    await usePayment().finalizePayment(order);

    expect(authorizePayment).toHaveBeenCalledWith({
      orderId: "order-1",
      paymentId: "order-payment-1",
      parameters: expect.arrayContaining([
        { key: "storeForFutureUse", value: "true" },
        { key: "consentId", value: "consent-1" },
      ]) as unknown,
    });
  });

  it("lets the buyer choose for an order the server does not require it for, though its cart has a consent", async () => {
    cardSaving.require("consent-of-another-order", "cart-1");
    const { container, queryByText } = renderForm({ order });
    const checkbox = () => container.querySelector<HTMLInputElement>('[data-test-id="authorize-net-save-card-input"]');

    await waitFor(() => expect(checkbox()).not.toBeNull());
    expect(checkbox()).not.toBeChecked();
    expect(checkbox()).toBeEnabled();
    expect(queryByText("shared.payment.saved_cards.save_card_required")).toBeNull();

    await usePayment().finalizePayment(order);

    const [{ parameters }] = vi.mocked(authorizePayment).mock.calls[0];
    expect(parameters).toContainEqual({ key: "storeForFutureUse", value: "false" });
    expect(parameters?.some((x) => x.key === "consentId")).toBe(false);
  });

  it("saves the card of an order the server requires it for, and leaves its consent to the server", async () => {
    vi.mocked(getOrderCardSavingRequired).mockResolvedValue(true);
    cardSaving.require("consent-of-another-order", "cart-1");
    const { container, findByText } = renderForm({ order });
    const checkbox = () => container.querySelector<HTMLInputElement>('[data-test-id="authorize-net-save-card-input"]');

    await waitFor(() => expect(checkbox()).not.toBeNull());
    expect(getOrderCardSavingRequired).toHaveBeenCalledWith("order-1");
    expect(checkbox()).toBeChecked();
    expect(checkbox()).toBeDisabled();
    expect(await findByText("shared.payment.saved_cards.save_card_required")).toBeInTheDocument();

    await usePayment().finalizePayment(order);

    const [{ parameters }] = vi.mocked(authorizePayment).mock.calls[0];
    expect(parameters).toContainEqual({ key: "storeForFutureUse", value: "true" });
    expect(parameters).toContainEqual({ key: "consentId", value: "" });
    expect(cardSaving.read({ cart })?.consentId).toBe("consent-of-another-order");
  });

  it("does not ask the server about a cart: the checkout gives a cart's requirement", async () => {
    const { container } = renderForm();

    await waitFor(() =>
      expect(container.querySelector('[data-test-id="authorize-net-save-card-input"]')).not.toBeNull(),
    );
    expect(getOrderCardSavingRequired).not.toHaveBeenCalled();
  });

  it("clears the requirement after a payment that carried it, and keeps one it did not use", async () => {
    cardSaving.require("consent-1", "cart-2");
    const first = renderForm();
    await waitFor(() =>
      expect(first.container.querySelector('[data-test-id="authorize-net-save-card-input"]')).not.toBeNull(),
    );

    await usePayment().finalizePayment(order);
    expect(cardSaving.read({ cart: { id: "cart-2" } })?.consentId).toBe("consent-1");
    first.unmount();

    cardSaving.require("consent-1", cart.id);
    const second = renderForm();
    await waitFor(() =>
      expect(second.container.querySelector('[data-test-id="authorize-net-save-card-input"]')).not.toBeNull(),
    );

    await usePayment().finalizePayment(order);
    expect(cardSaving.read({ cart })).toBeUndefined();
  });

  it("asks nothing and sends no consent when no requirement applies", async () => {
    const { container } = renderForm();
    await waitFor(() =>
      expect(container.querySelector('[data-test-id="authorize-net-save-card-input"]')).not.toBeNull(),
    );

    await usePayment().finalizePayment(order);

    const [{ parameters }] = vi.mocked(authorizePayment).mock.calls[0];
    expect(parameters).toContainEqual({ key: "storeForFutureUse", value: "false" });
    expect(parameters?.some((x) => x.key === "consentId")).toBe(false);
  });

  describe("shared payment readiness", () => {
    it("is not ready with a preselected saved card until the form is initialized", async () => {
      mocks.savedCards = [{ id: "card-1", isDefault: true }];
      let acceptJsLoaded!: () => void;
      mocks.loadAcceptJS.mockReturnValue(new Promise<void>((resolve) => (acceptJsLoaded = resolve)));

      renderForm();
      await waitFor(() => expect(mocks.loadAcceptJS).toHaveBeenCalled());
      await nextTick();

      expect(usePayment().isValidCardData.value).toBe(false);
      expect(usePayment().isCanFinalizePayment.value).toBe(false);

      acceptJsLoaded();
      await waitFor(() => expect(usePayment().isCanFinalizePayment.value).toBe(true));
    });

    it("stays not ready with a preselected saved card when the initialization fails", async () => {
      mocks.savedCards = [{ id: "card-1", isDefault: true }];
      vi.mocked(initializeCartPayment).mockResolvedValue({
        isSuccess: false,
        paymentActionType: "PreparedForm",
        errorMessage: "unavailable",
      });

      const { findByText } = renderForm();
      expect(await findByText("unavailable")).toBeInTheDocument();

      expect(usePayment().isValidCardData.value).toBe(false);
      expect(usePayment().isCanFinalizePayment.value).toBe(false);
    });

    it("takes its processor out of the shared state when it unmounts", async () => {
      const { unmount } = renderForm();
      await waitFor(() => expect(usePayment().isCanFinalizePayment.value).toBe(true));

      unmount();

      expect(usePayment().isCanFinalizePayment.value).toBe(false);
      expect(await usePayment().finalizePayment(order)).toBeUndefined();
      expect(authorizePayment).not.toHaveBeenCalled();
    });

    it("leaves a processor registered by another form in place", async () => {
      const { unmount } = renderForm();
      await waitFor(() => expect(usePayment().isCanFinalizePayment.value).toBe(true));
      const otherProcessor = vi.fn().mockResolvedValue(null);
      usePayment().registerPaymentProcessor(otherProcessor);

      unmount();
      await usePayment().finalizePayment(order);

      expect(otherProcessor).toHaveBeenCalledWith(order);
      usePayment().registerPaymentProcessor(null);
    });
  });

  it.each(["card-chosen", "new"])("shares the choice of %s over the default card until the form closes", async (id) => {
    mocks.savedCards = [{ id: "card-default", isDefault: true }, { id: "card-chosen" }];

    const { unmount, findByRole } = renderForm();
    await waitFor(() => expect(usePayment().selectedSavedCardId.value).toBe("card-default"));

    (await findByRole("button", { name: id })).click();
    await waitFor(() => expect(usePayment().selectedSavedCardId.value).toBe(id));

    unmount();
    expect(usePayment().selectedSavedCardId.value).toBeUndefined();
  });

  it("opens with a new card when the buyer had chosen one, and keeps sharing that choice", async () => {
    mocks.savedCards = [{ id: "card-default", isDefault: true }];
    window.history.replaceState({}, "", "?card=new");

    const { findByRole } = renderForm({ order });

    expect(await findByRole("button", { name: "new", pressed: true })).toBeInTheDocument();
    expect(usePayment().selectedSavedCardId.value).toBe("new");
    window.history.replaceState({}, "", window.location.pathname);
  });
});
