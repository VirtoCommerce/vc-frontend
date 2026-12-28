import postcss from "postcss";
import { afterEach, describe, expect, it, vi } from "vitest";
import { inlineIcons } from "./icons";

const SVG = "<svg/>";
const INLINED = `url("data:image/svg+xml,${encodeURIComponent(SVG)}")`;

async function inline(value: string): Promise<string> {
  const root = postcss.parse(`a { background: ${value}; }`);
  await inlineIcons(root);

  return root.toString();
}

describe("inlineIcons", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(["solid/circle-mask", "outline/box", "flags/fr"])("inlines %s from its own file", async (name) => {
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(new Response(SVG)));
    vi.stubGlobal("fetch", fetchMock);

    expect(await inline(`url("@/ui-kit/icons/${name}.svg")`)).toContain(INLINED);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([expect.stringContaining(`/icons/${name}.svg`)]);
  });

  it.each(["solid/no-such-icon", "outline/no-such-icon", "flags/no-such-flag", "no-such-folder/box"])(
    "leaves the unknown %s as written",
    async (name) => {
      const fetchMock = vi.fn(() => Promise.resolve(new Response(SVG)));
      vi.stubGlobal("fetch", fetchMock);
      const value = `url("@/ui-kit/icons/${name}.svg")`;

      expect(await inline(value)).toContain(value);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
});
