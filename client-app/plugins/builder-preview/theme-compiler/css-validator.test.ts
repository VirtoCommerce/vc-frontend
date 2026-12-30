import { describe, expect, it } from "vitest";
import { validateThemeCss } from "./css-validator";

const ASSETS = "https://cdn.example.com/assets/";
const HTML = 'html[data-design="sb-test"]';
const LONE_SURROGATE = "\uD83D";

function inLayer(css: string, layer = "vc.design.kit"): string {
  return `@layer ${layer} { ${css} }`;
}

function rule(declarations: string): string {
  return inLayer(`${HTML} .a { ${declarations} }`);
}

/** A rule below a layer and `depth - 1` conditional rules. */
function nested(depth: number): string {
  return inLayer(`${"@media print { ".repeat(depth - 1)}${HTML} { margin: 0 }${" }".repeat(depth - 1)}`);
}

function rulesOf(css: string): string[] {
  return [...new Set(validateThemeCss(css, "sb-test", ASSETS).map((error) => error.rule))];
}

describe("validateThemeCss", () => {
  it.each([
    ["layer", "a list of the theme's layers", "@layer theme, vc.design.kit, vc.design.app, vc.preset;"],
    [
      "layer",
      "@media, @supports and @container",
      inLayer(`@media print { @supports (gap: 0) { @container (width > 1px) { ${HTML} { gap: 0 } } } }`),
    ],
    [
      "layer",
      "a named container's min-width",
      inLayer(`@container category-products (min-width: 72rem) { ${HTML} .a { --category-products-columns: 5 } }`),
    ],
    ["layer", "an unnamed container's width range", inLayer(`@container (width < 56rem) { ${HTML} .a { gap: 0 } }`)],
    ["layer", "@keyframes outside a layer", "@keyframes a { from { opacity: 0 } 50%, to { opacity: 1 } }"],
    ["selector", "the theme's html", inLayer(`${HTML}, html.dark[data-design=sb-test] .a > .b { margin: 0 }`)],
    ["selector", "a preset's html", inLayer('html[data-preset="sb-test"] { --vc-a: 1px }', "vc.preset")],
    ["forbidden", "scroll-behavior", rule("scroll-behavior: smooth")],
    ["syntax", "flat rules", rule("margin: 0; padding: 0")],
    ["syntax", "@charset first", `@charset "utf-8";${rule("margin: 0")}`],
    ["syntax", "rules nested 16 deep", nested(16)],
    ["size", "1 MiB", `/*${"a".repeat(1024 * 1024 - 4)}*/`],
    ["escapes", "an escaped brace in a selector", inLayer(`${HTML} .a\\{b { margin: 0 }`)],
    ["escapes", "an escape that stands for no character", rule(String.raw`content: "\0 \d83d \110000"`)],
    ["escapes", "an escaped url name with a file of the library", rule(`background: u\\72l("${ASSETS}a.png")`)],
    ["BOM", "a byte order mark", `\uFEFF${rule("margin: 0")}`],
    ["CRLF", "Windows line breaks", inLayer(`\r\n${HTML} .a {\r\n margin: 0;\r\n padding: 0 }`)],
    ["url", "a file of the asset library", rule(`background: url("${ASSETS}a.png")`)],
    ["url", "a data image", rule('background: url("data:image/png;base64,AAAA")')],
    ["url", "a local font", inLayer('@font-face { font-family: "A"; src: local("A") }')],
  ])("%s: takes %s", (_rule, _case, css) => {
    expect(rulesOf(css)).toEqual([]);
  });

  it.each([
    ["layer", "a rule outside a layer", `${HTML} { margin: 0 }`],
    ["layer", "another layer", inLayer(`${HTML} { margin: 0 }`, "utilities")],
    ["layer", "an escaped dot in a layer's name", inLayer(`${HTML} { margin: 0 }`, "vc\\.design.app")],
    [
      "layer",
      "an escaped dot in the preset layer's name",
      inLayer('html[data-design="sb-test"] { margin: 0 }', "vc\\2e preset"),
    ],
    ["layer", "an escaped dot in a list of layers", "@layer theme, vc\\.preset;"],
    ["layer", "a nested layer", inLayer("@layer theme;")],
    ["layer", "@scope", inLayer("@scope (.a) { .b { margin: 0 } }")],
    ["layer", "@import", '@import "a.css";'],
    ["layer", "an escaped @import", '@\\69MPORT "a.css";'],
    ["selector", "another element", inLayer("body { margin: 0 }")],
    ["selector", "another theme's html", inLayer('html[data-design="sb-other"] { margin: 0 }')],
    ["selector", "a second selector without the html", inLayer(`${HTML} .a, .b { margin: 0 }`)],
    ["selector", "the html negated", inLayer(`html:not([data-design="sb-test"]) .a { margin: 0 }`)],
    ["selector", "the html in :is()", inLayer(`:is(${HTML}, body) { margin: 0 }`)],
    ["selector", "a design's html in the preset layer", inLayer(`${HTML} { --vc-a: 1px }`, "vc.preset")],
    ["forbidden", "behavior", rule('behavior: "a"')],
    ["forbidden", "behavior before a space", rule('behavior : "a"')],
    ["forbidden", "javascript: in a comment", rule("/* javascript: */ margin: 0")],
    ["forbidden", "expression()", rule("width: expression(1)")],
    ["forbidden", "javascript: in a string", rule('content: "java\\9script:"')],
    ["syntax", "a nested rule", rule(".b { margin: 0 }")],
    ["syntax", "an unclosed block", `@layer vc.design.kit { ${HTML} { margin: 0`],
    ["syntax", "an unclosed string", rule('content: "a\n')],
    ["syntax", "a brace that closes no block", "}"],
    ["syntax", "@charset after a rule", `${rule("margin: 0")}@charset "utf-8";`],
    ["syntax", "rules nested 17 deep", nested(17)],
    ["size", "more than 1 MiB", `/*${"a".repeat(1024 * 1024 - 3)}*/`],
    ["size", "half of a surrogate pair", `/* ${LONE_SURROGATE} */`],
    ["url", "another host", rule('background: url("https://evil.example.com/a.png")')],
    ["url", "another host without its protocol", rule("background: url(//evil.example.com/a.png)")],
    ["url", "another host under an escaped name", rule('background: u\\72l("https://evil.example.com/a.png")')],
    ["url", "another host in image-set()", rule('background: image-set("https://evil.example.com/a.png" 1x)')],
    [
      "url",
      "another host after a function named as an escaped [",
      rule('background: image-set(\\[() "https://evil.example.com/a.png" 1x)'),
    ],
    [
      "url",
      "another host after a function named as an escaped {",
      rule('background: image-set(\\{() "https://evil.example.com/a.png" 1x)'),
    ],
    [
      "url",
      "another host in an image function spelled with a Kelvin sign",
      rule('background: -web\\212A it-image-set("https://evil.example.com/a.png" 1x)'),
    ],
    ["url", "var() in an image function", rule("background: image-set(var(--a) 1x)")],
    ["url", "another host's font", inLayer('@font-face { src: url("https://evil.example.com/a.woff2") }')],
  ])("%s: refuses %s", (name, _case, css) => {
    expect(rulesOf(css)).toContain(name);
  });

  it.each([
    ["a byte order mark", "\uFEFF"],
    ["Windows line breaks", "\r\n\r\n"],
  ])("places an error after %s where it stands in the CSS as given", (_case, prefix) => {
    const css = `${prefix}${inLayer("body { margin: 0 }")}`;

    expect(validateThemeCss(css, "sb-test", ASSETS)).toEqual([
      expect.objectContaining({ rule: "selector", offset: css.indexOf("body") }),
    ]);
  });
});
