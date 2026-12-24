import { beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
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

  it("starts with the buyer's own orders", () => {
    expect(useOrderScope().orderScope.value).toBe("private");
  });

  it("keeps the chosen scope for the next view of the same user", async () => {
    useOrderScope().setOrderScope("organization");
    await nextTick();

    expect(useOrderScope().orderScope.value).toBe("organization");
  });

  it("shares a changed scope with every caller, so the account menu and the page stay in step", async () => {
    const menu = useOrderScope();
    const page = useOrderScope();

    menu.setOrderScope("organization");
    await nextTick();

    expect(page.orderScope.value).toBe("organization");
  });

  it("keeps the choice when the menu closes right after it", async () => {
    const page = useOrderScope();
    const menuScope = effectScope();
    const menu = menuScope.run(() => useOrderScope())!;

    menu.setOrderScope("organization");
    menuScope.stop();
    await nextTick();

    expect(page.orderScope.value).toBe("organization");
  });

  it("shows the buyer's own orders without the permission to view the organization's", async () => {
    useOrderScope().setOrderScope("organization");
    await nextTick();
    mocks.canViewOrganizationOrders = false;

    const { orderScope, canViewOrganizationOrders } = useOrderScope();

    expect(canViewOrganizationOrders.value).toBe(false);
    expect(orderScope.value).toBe("private");
  });
});
