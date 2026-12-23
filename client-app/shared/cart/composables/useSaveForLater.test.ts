import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { useSavedForLater } from "./useSaveForLater";

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), error: vi.fn() }));

vi.mock("@vue/apollo-composable", () => ({ useMutation: () => ({ mutate: vi.fn(), loading: ref(false) }) }));

vi.mock("@/core/composables/useMutationBatcher", () => ({
  useMutationBatcher: () => ({ add: mocks.mutate, overflowed: ref(false), loading: ref(false) }),
}));

vi.mock("@/core/api/graphql/cart/queries/getSavedForLater", () => ({ getSavedForLater: vi.fn() }));

vi.mock("@/core/utilities", () => ({ Logger: { error: mocks.error } }));

describe("moveFromSavedForLater", () => {
  beforeEach(() => {
    mocks.mutate.mockReset();
    mocks.error.mockReset();
  });

  it("tells that the items were moved, and keeps what is left of the list", async () => {
    const list = { id: "list-1", items: [] };
    mocks.mutate.mockResolvedValue({ data: { moveFromSavedForLater: { list } } });
    const { moveFromSavedForLater, savedForLaterList } = useSavedForLater();

    await expect(moveFromSavedForLater("cart-1", ["line-1"])).resolves.toBe(true);
    expect(savedForLaterList.value).toEqual(list);
  });

  it("tells that they were not when the request failed", async () => {
    mocks.mutate.mockRejectedValue(new Error("offline"));

    await expect(useSavedForLater().moveFromSavedForLater("cart-1", ["line-1"])).resolves.toBe(false);
    expect(mocks.error).toHaveBeenCalledOnce();
  });

  it("tells that they were not when the answer has no result", async () => {
    mocks.mutate.mockResolvedValue({ data: {} });

    await expect(useSavedForLater().moveFromSavedForLater("cart-1", ["line-1"])).resolves.toBe(false);
  });
});
