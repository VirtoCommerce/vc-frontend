import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUserOrders } from "./useUserOrders";

const mocks = vi.hoisted(() => ({
  getOrders: vi.fn(),
  getOrganizationOrders: vi.fn(),
}));

vi.mock("@/core/api/graphql/orders", () => ({
  getOrders: mocks.getOrders,
  getOrganizationOrders: mocks.getOrganizationOrders,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

function response(id: string) {
  return { items: [{ id }], totalCount: 1, term_facets: [] };
}

describe("useUserOrders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the latest request's orders when an earlier one answers last", async () => {
    const first = deferred<ReturnType<typeof response>>();
    const second = deferred<ReturnType<typeof response>>();
    mocks.getOrders.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const { fetchOrders, orders, loading } = useUserOrders({});
    const firstFetch = fetchOrders("private", "status:New");
    const secondFetch = fetchOrders("private", "status:Completed");

    second.resolve(response("completed-order"));
    await secondFetch;
    first.resolve(response("new-order"));
    await firstFetch;

    expect(orders.value.map((order) => order.id)).toEqual(["completed-order"]);
    expect(loading.value).toBe(false);
  });

  it("stays loading while a newer request is still on its way", async () => {
    const first = deferred<ReturnType<typeof response>>();
    const second = deferred<ReturnType<typeof response>>();
    mocks.getOrders.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const { fetchOrders, loading } = useUserOrders({});
    const firstFetch = fetchOrders();
    void fetchOrders();

    first.resolve(response("old-order"));
    await firstFetch;

    expect(loading.value).toBe(true);
  });
});
