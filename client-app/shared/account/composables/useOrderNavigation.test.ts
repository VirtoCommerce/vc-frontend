import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { BrowserTargetType } from "@/core/enums";
import { useOrderNavigation } from "./useOrderNavigation";
import type { CustomerOrderType } from "@/core/api/graphql/types";

const browserTarget = ref(BrowserTargetType.BLANK);
const resolve = vi.fn<(route: unknown) => { href: string }>(() => ({ href: "#/account/orders/o-1" }));
const open = vi.fn();

vi.mock("vue-router", () => ({ useRouter: () => ({ resolve }) }));
vi.mock("@/core/composables", () => ({ useBrowserTarget: () => ({ browserTarget }) }));

const order = { id: "o-1" } as CustomerOrderType;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("open", open);
  globalThis.location.hash = "";
});

describe("useOrderNavigation", () => {
  it("opens the order in a new tab when the store settings ask for one", () => {
    browserTarget.value = BrowserTargetType.BLANK;

    useOrderNavigation().goToOrderDetails(order);

    expect(resolve).toHaveBeenCalledWith({ name: "OrderDetails", params: { orderId: "o-1" } });
    expect(open).toHaveBeenCalledWith("#/account/orders/o-1", "_blank", "noopener,noreferrer");
    expect(globalThis.location.hash).toBe("");
  });

  it("opens the order in the same tab otherwise", () => {
    browserTarget.value = BrowserTargetType.SELF;

    useOrderNavigation().goToOrderDetails(order);

    expect(open).not.toHaveBeenCalled();
    expect(globalThis.location.hash).toBe("#/account/orders/o-1");
  });
});
