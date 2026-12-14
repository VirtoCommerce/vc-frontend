import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUserQuotes } from "./useUserQuotes";

const getQuotes = vi.hoisted(() => vi.fn());

vi.mock("./api/graphql", () => ({ getQuotes }));
vi.mock("@/core/utilities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/utilities")>()),
  Logger: { error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

beforeEach(() => {
  getQuotes.mockReset().mockResolvedValue({ items: [], totalCount: 0 });
});

describe("useUserQuotes appliedKeyword", () => {
  it("is the trimmed keyword of the last fetch that landed, not the one being typed", async () => {
    const { keyword, appliedKeyword, fetchQuotes } = useUserQuotes();

    keyword.value = " abc ";
    await fetchQuotes();

    expect(getQuotes).toHaveBeenCalledWith(expect.objectContaining({ keyword: "abc" }));
    expect(appliedKeyword.value).toBe("abc");

    keyword.value = "xyz";

    expect(appliedKeyword.value).toBe("abc");
  });

  it("stays as it was when a fetch fails", async () => {
    const { keyword, appliedKeyword, fetchQuotes } = useUserQuotes();

    keyword.value = "abc";
    await fetchQuotes();

    getQuotes.mockRejectedValueOnce(new Error("network"));
    keyword.value = "xyz";

    await expect(fetchQuotes()).rejects.toThrow("network");
    expect(appliedKeyword.value).toBe("abc");
  });

  it("clears once a fetch with no keyword lands, as the page's reset makes", async () => {
    const { keyword, appliedKeyword, fetchQuotes } = useUserQuotes();

    keyword.value = "abc";
    await fetchQuotes();

    keyword.value = "";
    await fetchQuotes();

    expect(appliedKeyword.value).toBe("");
  });
});
