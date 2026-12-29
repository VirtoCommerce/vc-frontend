import { afterEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@/core/utilities";
import { compileTheme } from "./index";

const INDEX = "designs/sb-test/index.scss";
const WIDGET = "designs/sb-test/blocks/vc-widget.scss";

function themeOf(widget: string): Record<string, string> {
  return {
    [INDEX]: `@use "sass:meta";
@layer vc.design.kit {
  html[data-design="sb-test"] {
    @include meta.load-css("blocks/vc-widget");
  }
}`,
    [WIDGET]: widget,
  };
}

const PRESETS = { "assets/presets/sb-test.json": "{}", "assets/presets/sb-test.dark.json": "{}" };

describe("compileTheme", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("finds a full theme free of violations and safe to show", async () => {
    const files = { ...PRESETS, ...themeOf(".vc-widget {\n  @apply p-4;\n}") };

    expect(await compileTheme("sb-test", files, undefined)).toMatchObject({
      css: expect.stringContaining("padding"),
      violations: [],
      hints: [],
      isSafe: true,
    });
  });

  it.each([
    ["a theme that writes no CSS", "sb-test", { [INDEX]: "" }, true],
    ["a name that is no theme's", "soft", { [INDEX]: "" }, false],
    ["a theme without index.scss", "sb-test", {}, false],
  ])("answers empty CSS and no error for %s", async (_case, theme, files, isSafe) => {
    const build = await compileTheme(theme, { ...PRESETS, ...files }, undefined);

    expect(build).toMatchObject({ css: "", isSafe });
    expect(build.error).toBeUndefined();
  });

  it.each([
    ["nothing", ""],
    ["only a comment", "/* later */\n"],
  ])("names the index file of a theme that holds %s, whose empty CSS Site Builder refuses", async (_case, index) => {
    const { css, violations } = await compileTheme("sb-test", { ...PRESETS, [INDEX]: index }, undefined);

    expect(css).toBe("");
    expect(violations).toEqual([{ file: INDEX, line: 0, rule: "css", message: "the theme writes no CSS" }]);
  });

  it("finds a theme that does not compile unsafe, and says why", async () => {
    expect(await compileTheme("sb-test", themeOf(".vc-widget {"), undefined)).toMatchObject({
      css: "",
      isSafe: false,
      error: expect.any(String),
    });
  });

  it("reads no autoprefixer setting from `process.env`, which the browser lacks", async () => {
    const reads: PropertyKey[] = [];
    const env = new Proxy(process.env, {
      get(target, name) {
        reads.push(name);

        return Reflect.get(target, name);
      },
    });
    vi.stubGlobal("process", Object.create(process, { env: { value: env } }));

    await compileTheme("sb-test", themeOf(".vc-widget {\n  margin: 0;\n}"), undefined).finally(() =>
      vi.unstubAllGlobals(),
    );

    expect(reads).not.toContain("AUTOPREFIXER_GRID");
  });

  it.each([
    ["print", "holds print rules"],
    ["(prefers-color-scheme: dark)", "follows the OS theme"],
  ])("hints at @media %s, which a bundled design may not hold", async (params, problem) => {
    const { hints, isSafe } = await compileTheme(
      "sb-test",
      themeOf(`.vc-widget {\n  @media ${params} {\n    margin: 0;\n  }\n}`),
      undefined,
    );

    expect(hints).toEqual([
      expect.objectContaining({ file: WIDGET, rule: "style/media", message: expect.stringContaining(problem) }),
    ]);
    expect(isSafe).toBe(true);
  });

  it("names a hint's own file and line", async () => {
    const { hints } = await compileTheme(
      "sb-test",
      themeOf(".vc-widget {\n  margin: 0;\n}\n\n.nope {\n  margin: 0;\n}"),
      undefined,
    );

    expect(hints).toEqual([
      expect.objectContaining({ file: WIDGET, line: 5, rule: expect.stringContaining("selector") }),
    ]);
  });

  it("names a violation's own file and line", async () => {
    const { violations } = await compileTheme(
      "sb-test",
      themeOf('.vc-widget {\n  background: url("https://example.com/a.png");\n}'),
      undefined,
    );

    expect(violations).toContainEqual(expect.objectContaining({ file: WIDGET, line: 2, rule: "url" }));
  });

  it("lets a block file restyle another component's block", async () => {
    const { hints } = await compileTheme("sb-test", themeOf(".vc-button {\n  margin: 0;\n}"), undefined);

    expect(hints).toEqual([]);
  });

  it("lets a file read an app block's own token set in the block's file", async () => {
    const index = `@use "sass:meta";
@layer vc.design.app {
  html[data-design="sb-test"] {
    @include meta.load-css("blocks/app-header");
    @include meta.load-css("blocks/bottom-header");
  }
}`;
    const { hints } = await compileTheme(
      "sb-test",
      {
        [INDEX]: index,
        "designs/sb-test/blocks/app-header.scss": ".app-header {\n  --app-header-tint: var(--color-neutral-50);\n}",
        "designs/sb-test/blocks/bottom-header.scss": ".bottom-header {\n  color: var(--app-header-tint);\n}",
      },
      undefined,
    );

    expect(hints).toEqual([]);
  });

  it("hints at a preset file that reads an app block's own token", async () => {
    const presetStyles = "assets/presets/sb-test.scss";
    const { hints } = await compileTheme(
      "sb-test",
      {
        [INDEX]: `@use "sass:meta";
@layer vc.design.app {
  html[data-design="sb-test"] {
    @include meta.load-css("blocks/app-header");
  }
}`,
        "designs/sb-test/blocks/app-header.scss": ".app-header {\n  --app-header-tint: var(--color-neutral-50);\n}",
        [presetStyles]: `@layer vc.preset {
  html[data-preset="sb-test"] .app-header {
    background-color: var(--app-header-tint);
  }
}`,
      },
      undefined,
    );

    expect(hints).toEqual([
      expect.objectContaining({
        file: presetStyles,
        line: 3,
        rule: "style/color",
        message: expect.stringContaining("is no preset variable"),
      }),
    ]);
  });

  it.each(['html[data-preset="sb-test"]:foo(:)', 'html[data-preset="sb-test"] .vc-button:foo(:)'])(
    "builds a theme whose preset file has the selector %s, which the hints' parser cannot read",
    async (selector) => {
      const debug = vi.spyOn(Logger, "debug").mockImplementation(() => undefined);
      const build = await compileTheme(
        "sb-test",
        {
          ...PRESETS,
          ...themeOf(".vc-widget {\n  margin: 0;\n}"),
          "assets/presets/sb-test.scss": `@layer vc.preset {\n  ${selector} {\n    --vc-button-radius: 0;\n  }\n}`,
        },
        undefined,
      );

      expect(build.error).toBeUndefined();
      expect(build.css).toContain(":foo(:)");
      expect(debug).toHaveBeenCalledWith(expect.stringContaining("[theme-compiler]"), expect.any(Error));
    },
  );

  it("hints once at a file named after no component's block, not at each selector in it", async () => {
    const file = "designs/sb-test/blocks/no-such-block.scss";
    const { hints } = await compileTheme(
      "sb-test",
      {
        [INDEX]: themeOf("")[INDEX].replace("vc.design.kit", "vc.design.app").replace("vc-widget", "no-such-block"),
        [file]: ".no-such-block {\n  margin: 0;\n}\n\n.no-such-block__title {\n  margin: 0;\n}",
      },
      undefined,
    );

    expect(hints).toEqual([expect.objectContaining({ file, line: 0, rule: "style/block" })]);
  });
});
