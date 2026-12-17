import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { useOrderScope } from "./useOrderScope";

const mocks = vi.hoisted(() => ({ canViewOrganizationOrders: true }));

vi.mock("./useUser", () => ({
  useUser: () => ({
    user: ref({ id: "user-1" }),
    checkPermissions: () => mocks.canViewOrganizationOrders,
  }),
}));

describe("useOrderScope", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.canViewOrganizationOrders = true;
  });

  it("starts with the user's own orders", () => {
    expect(useOrderScope().orderScope.value).toBe("private");
  });

  it("shares a changed scope with every caller, so the menu and the page stay in step", async () => {
    const menu = useOrderScope();
    const page = useOrderScope();

    menu.setOrderScope("organization");
    await Promise.resolve();

    expect(page.orderScope.value).toBe("organization");
  });

  it("keeps a user without the organization orders permission on their own orders", () => {
    localStorage.setItem("order-scope-user-1", "organization");
    mocks.canViewOrganizationOrders = false;

    const { orderScope, canViewOrganizationOrders } = useOrderScope();

    expect(canViewOrganizationOrders.value).toBe(false);
    expect(orderScope.value).toBe("private");
  });
});
