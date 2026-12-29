import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { getCardPaymentMethods } from "@/core/api/graphql/payment";
import { initPaymentMethodsMenu } from "./menu";

const mergeMenuSchema = vi.fn();
const isAuthenticated = ref(true);

vi.mock("@/core/api/graphql/payment", () => ({ getCardPaymentMethods: vi.fn() }));
vi.mock("@/core/composables", () => ({ useNavigations: () => ({ mergeMenuSchema }) }));
vi.mock("@/core/utilities", () => ({ Logger: { warn: vi.fn() } }));
vi.mock("@/shared/account/composables", () => ({ useUser: () => ({ isAuthenticated }) }));

describe("initPaymentMethodsMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isAuthenticated.value = true;
  });

  it("adds Payment methods to the account menu when the store has a payment method that saves cards", async () => {
    vi.mocked(getCardPaymentMethods).mockResolvedValue([{ paymentMethodCode: "AuthorizeNetPaymentMethod" }] as Awaited<
      ReturnType<typeof getCardPaymentMethods>
    >);

    await initPaymentMethodsMenu();

    expect(mergeMenuSchema).toHaveBeenCalledOnce();
    const schema = mergeMenuSchema.mock.calls[0][0];
    expect(schema.header.desktop.user.children[0]).toMatchObject({
      id: "payment-methods",
      route: { name: "PaymentMethods" },
    });
    expect(schema.header.mobile.user.children[0]).toMatchObject({
      id: "payment-methods",
      route: { name: "PaymentMethods" },
    });
  });

  it("leaves the menu alone when no payment method of the store saves cards", async () => {
    vi.mocked(getCardPaymentMethods).mockResolvedValue([]);

    await initPaymentMethodsMenu();

    expect(mergeMenuSchema).not.toHaveBeenCalled();
  });

  it("leaves the menu alone when the payment methods can't be loaded", async () => {
    vi.mocked(getCardPaymentMethods).mockRejectedValue(new Error("network"));

    await initPaymentMethodsMenu();

    expect(mergeMenuSchema).not.toHaveBeenCalled();
  });

  it("asks nothing for a shopper who isn't signed in", async () => {
    isAuthenticated.value = false;

    await initPaymentMethodsMenu();

    expect(getCardPaymentMethods).not.toHaveBeenCalled();
  });
});
