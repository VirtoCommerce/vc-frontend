import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@/core/utilities/logger";
import { embedFontFiles, embedFontStylesheets } from "./scene-fonts";

const LATIN = "https://store.test/cf-fonts/lato/latin.woff2";
const CYRILLIC = "https://store.test/cf-fonts/lato/cyrillic.woff2";
const STYLESHEET = "https://fonts.googleapis.com/css2?family=Inter";
const DATA_URL = 'url("data:font/woff2;base64,Zm9udA==")';

function face(url: string, range?: string): string {
  const unicodeRange = range ? ` unicode-range: ${range};` : "";

  return `@font-face { font-family: "Lato"; src: url("${url}") format("woff2");${unicodeRange} }`;
}

describe("scene fonts", () => {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>();
  const { signal } = new AbortController();

  beforeEach(() => {
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        url === STYLESHEET
          ? new Response(face(LATIN, "U+0000-00FF"))
          : ({ ok: true, blob: () => Promise.resolve(new Blob(["font"], { type: "font/woff2" })) } as Response),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(Logger, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });

  it("embeds the font files the text needs and leaves the other rules as they are", async () => {
    const latin = face(LATIN, "U+0000-00FF, U+0131");
    const embeddedLatin = latin.replace(`url("${LATIN}")`, DATA_URL);
    const cyrillic = face(CYRILLIC, "U+0400-045F");

    const embedded = await embedFontFiles(`.a { color: red; }\n${latin}\n${cyrillic}`, "Cart", signal);

    expect(embedded).toBe(`.a { color: red; }\n${embeddedLatin}\n${cyrillic}`);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("matches a wildcard range", async () => {
    const cyrillic = face(CYRILLIC, "U+04??");

    expect(await embedFontFiles(cyrillic, "\u041a", signal)).toContain(DATA_URL);
    expect(await embedFontFiles(cyrillic, "Cart", signal)).toBe(cyrillic);
  });

  it("embeds a font file that names no range", async () => {
    expect(await embedFontFiles(face(LATIN), "Cart", signal)).toContain(DATA_URL);
  });

  it("keeps the address of a font file that cannot be read", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    expect(await embedFontFiles(face(LATIN), "Cart", signal)).toBe(face(LATIN));
  });

  it("gives a stylesheet's fonts with their files embedded", async () => {
    const { css, failedHrefs } = await embedFontStylesheets([STYLESHEET], "Cart", signal);

    expect(css).toContain(DATA_URL);
    expect(failedHrefs).toEqual([]);
  });

  it("reads a stylesheet's relative font files from the stylesheet's own folder", async () => {
    const stylesheet = "https://store.test/fonts/brand.css";
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        url === stylesheet
          ? new Response(`${face("brand.woff2")}\n${face("cyrillic.woff2", "U+0400-045F")}`)
          : ({ ok: true, blob: () => Promise.resolve(new Blob(["font"], { type: "font/woff2" })) } as Response),
      ),
    );

    const { css } = await embedFontStylesheets([stylesheet], "Cart", signal);

    expect(css).toContain(DATA_URL);
    expect(css).toContain(face("https://store.test/fonts/cyrillic.woff2", "U+0400-045F"));
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([stylesheet, "https://store.test/fonts/brand.woff2"]);
  });

  it("names a stylesheet that cannot be read, for the scene to link", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 500 }));

    expect(await embedFontStylesheets([STYLESHEET], "Cart", signal)).toEqual({ css: "", failedHrefs: [STYLESHEET] });
  });
});
