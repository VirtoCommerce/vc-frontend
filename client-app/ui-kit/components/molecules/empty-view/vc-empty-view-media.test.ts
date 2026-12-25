import { readFile } from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { EMPTY_VIEW_DRAWINGS, loadEmptyViewDrawing, resolveEmptyViewMedia } from "./vc-empty-view-media";

const VALID_SVG = '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="1" cy="1" r="1"/></svg>';

beforeAll(() => {
  // The drawings resolve to asset URLs and are fetched at runtime; there is no server under vitest, so serve them
  // from disk.
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input).replace(/^\/@fs/, "");
    const filePath = url.startsWith("/") && !url.startsWith("//") ? path.join(process.cwd(), url) : url;
    try {
      return new Response(await readFile(filePath, "utf8"), { status: 200 });
    } catch {
      return new Response("", { status: 404 });
    }
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

async function withFetch<T>(mock: typeof fetch, run: () => Promise<T>): Promise<T> {
  const diskFetch = globalThis.fetch;
  globalThis.fetch = mock;

  try {
    return await run();
  } finally {
    globalThis.fetch = diskFetch;
  }
}

// A loader stays memoized for the module's lifetime, so each test loads a drawing no other test loads.
describe("loadEmptyViewDrawing", () => {
  it("returns an empty string without a name or for an unknown name", async () => {
    expect(await loadEmptyViewDrawing()).toBe("");
    expect(await loadEmptyViewDrawing("__does_not_exist__")).toBe("");
  });

  it("loads a drawing from its file", async () => {
    const raw = await loadEmptyViewDrawing("cart");

    expect(raw).toContain("<svg");
    expect(raw).toContain("viewBox");
  });

  it("strips scripts and event handlers from the fetched SVG", async () => {
    const maliciousSvg =
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect onload="alert(2)" width="10" height="10"/></svg>';

    const raw = await withFetch(
      vi.fn(async () => new Response(maliciousSvg, { status: 200 })),
      () => loadEmptyViewDrawing("compare"),
    );

    expect(raw).not.toContain("<script");
    expect(raw).not.toContain("onload");
    expect(raw).toContain("<rect");
  });

  it("returns an empty string when the server answers with an error status", async () => {
    const raw = await withFetch(
      vi.fn(async () => new Response(VALID_SVG, { status: 500 })),
      () => loadEmptyViewDrawing("coupons"),
    );

    expect(raw).toBe("");
  });

  it("fetches a drawing once however often it is loaded", async () => {
    const fetchSpy = vi.fn(async () => new Response(VALID_SVG, { status: 200 }));

    const [first, second] = await withFetch(fetchSpy, async () => [
      await loadEmptyViewDrawing("customers"),
      await loadEmptyViewDrawing("customers"),
    ]);

    expect(first).toContain("<circle");
    expect(second).toContain("<circle");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("fetches again after a failed load", async () => {
    let shouldFail = true;
    const fetchSpy = vi.fn(async () => {
      if (shouldFail) {
        throw new TypeError("network");
      }
      return new Response(VALID_SVG, { status: 200 });
    });

    const [failed, recovered] = await withFetch(fetchSpy, async () => {
      const first = await loadEmptyViewDrawing("documents");
      shouldFail = false;
      return [first, await loadEmptyViewDrawing("documents")];
    });

    expect(failed).toBe("");
    expect(recovered).toContain("<circle");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

const byName = new Intl.Collator("en").compare;

const DRAWING_FILES = Object.keys(import.meta.glob("../../../images/empty-states/*.svg"))
  .map((file) => path.basename(file, ".svg"))
  .sort(byName);
const VARIANT_DRAWINGS = new Set(["error", "no-results"]);

describe("the drawing table", () => {
  it("names every bundled drawing but the ones the variants own, and nothing else", () => {
    expect([...EMPTY_VIEW_DRAWINGS].sort(byName)).toEqual(DRAWING_FILES.filter((name) => !VARIANT_DRAWINGS.has(name)));
  });

  it.each(["search", "error"])("gives %s a bundled drawing", (variant) => {
    expect(DRAWING_FILES).toContain(resolveEmptyViewMedia({ variant }).drawing);
  });

  it("gives every drawing and variant a glyph from the outline icon set", () => {
    const glyphs = [
      ...EMPTY_VIEW_DRAWINGS.map((icon) => resolveEmptyViewMedia({ variant: "empty", icon }).glyph),
      ...["search", "error"].map((variant) => resolveEmptyViewMedia({ variant }).glyph),
    ];
    // A glob relative to this file, not a path from the working directory: the kit's own repository has no client-app.
    const outlineIcons = new Set(
      Object.keys(import.meta.glob("../../../icons/outline/*.svg")).map((file) => path.basename(file, ".svg")),
    );

    expect(glyphs.filter((glyph) => !glyph || !outlineIcons.has(glyph))).toEqual([]);
  });

  it("lets color win over the variant's and the drawing's own", () => {
    expect(resolveEmptyViewMedia({ variant: "error", color: "info" }).color).toBe("info");
    expect(resolveEmptyViewMedia({ variant: "empty", icon: "access-denied", color: "info" }).color).toBe("info");
    expect(resolveEmptyViewMedia({ variant: "empty", icon: "bell", color: "info" }).color).toBe("info");
  });
});
