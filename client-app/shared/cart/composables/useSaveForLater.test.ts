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

  it("tells which items were moved, and keeps what is left of the list", async () => {
    const list = { id: "list-1", items: [{ id: "line-2" }] };
    mocks.mutate.mockResolvedValue({ data: { moveFromSavedForLater: { list } } });
    const { moveFromSavedForLater, savedForLaterList } = useSavedForLater();

    await expect(moveFromSavedForLater("cart-1", ["line-1", "line-2"])).resolves.toEqual(["line-1"]);
    expect(savedForLaterList.value).toEqual(list);
  });

  it("tells of none when the request failed", async () => {
    mocks.mutate.mockRejectedValue(new Error("offline"));

    await expect(useSavedForLater().moveFromSavedForLater("cart-1", ["line-1"])).resolves.toEqual([]);
    expect(mocks.error).toHaveBeenCalledOnce();
  });

  it("tells of none when the answer has no result", async () => {
    mocks.mutate.mockResolvedValue({ data: {} });

    await expect(useSavedForLater().moveFromSavedForLater("cart-1", ["line-1"])).resolves.toEqual([]);
  });
});
