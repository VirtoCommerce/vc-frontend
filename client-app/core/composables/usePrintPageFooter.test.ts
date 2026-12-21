// @vitest-environment node
import { useHead } from "@unhead/vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";
import { useBrandProfile } from "./useBrandProfile";
import { toCssString, toPageNumberContent, usePrintPageFooter } from "./usePrintPageFooter";

vi.mock("@unhead/vue", () => ({ useHead: vi.fn() }));
vi.mock("./useBrandProfile", () => ({ useBrandProfile: vi.fn() }));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (_key: string, params: { page: string; pages: string }) => `Page ${params.page} of ${params.pages}`,
  }),
}));

type StyleEntryType = { key: string; textContent: string };

function lastStyleGetter(): () => StyleEntryType[] {
  const input = vi.mocked(useHead).mock.calls.at(-1)?.[0] as { style: () => StyleEntryType[] };
  return input.style;
}

function mockStoreName(storeName?: string): void {
  vi.mocked(useBrandProfile).mockReturnValue({
    storeName: computed(() => storeName),
  } as unknown as ReturnType<typeof useBrandProfile>);
}

describe("usePrintPageFooter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("puts the store name on the left and the page counters on the right", () => {
    mockStoreName("Acme Supply");
    usePrintPageFooter();

    const [style] = lastStyleGetter()();

    expect(style.key).toBe("print-page-footer");
    expect(style.textContent).toBe(
      '@media print { @page { @bottom-left { content: "Acme Supply"; } ' +
        '@bottom-right { content: "Page " counter(page) " of " counter(pages); } } }',
    );
  });

  it("puts a document's own text in place of the store name", () => {
    mockStoreName("Acme Supply");
    usePrintPageFooter(() => "Acme Supply · Order confirmation CO-1");

    const [style] = lastStyleGetter()();

    expect(style.textContent).toContain('@bottom-left { content: "Acme Supply · Order confirmation CO-1"; }');
  });

  it("leaves the left box empty without a store name", () => {
    mockStoreName("  ");
    usePrintPageFooter();

    expect(lastStyleGetter()()[0].textContent).not.toContain("@bottom-left");
  });
});

describe("toCssString", () => {
  it("escapes what could end the string or the style element", () => {
    expect(toCssString('A "B" \\ C\n</style>')).toBe('"A \\"B\\" \\\\ C\\A \\3C /style>"');
  });
});

describe("toPageNumberContent", () => {
  it("keeps a translation that starts with the counter", () => {
    expect(toPageNumberContent("\u0000page\u0000 / \u0000pages\u0000 ページ")).toBe(
      'counter(page) " / " counter(pages) " ページ"',
    );
  });
});
