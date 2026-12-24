import { describe, expect, it } from "vitest";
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

describe("compileTheme", () => {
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
});
