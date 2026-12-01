import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { dataChangedEvent } from "@/shared/broadcast/utils/events";
import { useCurrencySwitch } from "./useCurrencySwitch";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  emit: vi.fn(),
  saveCurrencyCode: vi.fn(),
}));

const cart = ref<{ id: string } | undefined>();

vi.mock("@vue/apollo-composable", () => ({ useMutation: () => ({ mutate: mocks.mutate }) }));
vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({
    currentCurrency: ref({ code: "USD" }),
    supportedCurrencies: ref([]),
    saveCurrencyCode: mocks.saveCurrencyCode,
  }),
}));
vi.mock("@/core/globals", () => ({
  globals: { userId: "user-1", storeId: "store-1", cultureName: "en-US", currencyCode: "USD" },
}));
vi.mock("@/shared/broadcast/composables/useBroadcast", () => ({ useBroadcast: () => ({ emit: mocks.emit }) }));
vi.mock("@/shared/cart/composables/useCart", () => ({ useShortCart: () => ({ cart }) }));

describe("useCurrencySwitch: selectCurrency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cart.value = undefined;
  });

  it("does nothing when the currency is already selected", async () => {
    cart.value = { id: "cart-1" };

    await useCurrencySwitch().selectCurrency("USD");

    expect(mocks.mutate).not.toHaveBeenCalled();
    expect(mocks.emit).not.toHaveBeenCalled();
    expect(mocks.saveCurrencyCode).not.toHaveBeenCalled();
  });

  it("re-prices the cart in the new currency", async () => {
    cart.value = { id: "cart-1" };

    await useCurrencySwitch().selectCurrency("EUR");

    expect(mocks.mutate).toHaveBeenCalledWith({
      command: {
        userId: "user-1",
        cartId: "cart-1",
        newCurrencyCode: "EUR",
        storeId: "store-1",
        cultureName: "en-US",
        currencyCode: "USD",
      },
    });
    expect(mocks.saveCurrencyCode).toHaveBeenCalledWith("EUR");
  });

  it("skips the cart mutation when there is no cart", async () => {
    await useCurrencySwitch().selectCurrency("EUR");

    expect(mocks.mutate).not.toHaveBeenCalled();
    expect(mocks.saveCurrencyCode).toHaveBeenCalledWith("EUR");
  });

  it("tells the other tabs that the data changed", async () => {
    await useCurrencySwitch().selectCurrency("EUR");

    expect(mocks.emit).toHaveBeenCalledWith(dataChangedEvent);
  });
});
