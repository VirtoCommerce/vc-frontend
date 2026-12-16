import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  declareSiteBuilderSections,
  getDeclaredSiteBuilderSections,
  resetDeclaredSiteBuilderSections,
  withdrawSiteBuilderSections,
} from "./site-builder-sections";
import type { ISiteBuilderSectionContributionType } from "./types";

const { loggerWarnMock } = vi.hoisted(() => ({ loggerWarnMock: vi.fn() }));

vi.mock("@/core/utilities", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Logger: { warn: loggerWarnMock, error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

function section(
  type: string,
  overrides: Partial<ISiteBuilderSectionContributionType> = {},
): ISiteBuilderSectionContributionType {
  return { type, kind: "section", schema: { name: "Promo", settings: [] }, ...overrides };
}

describe("declareSiteBuilderSections", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetDeclaredSiteBuilderSections();
  });

  it("declares a plugin's section and block types under their own type", () => {
    declareSiteBuilderSections("sample", [
      section("sample-promo"),
      section("sample-promo-item", { kind: "block", schema: { name: { "en-US": "Item" }, settings: [] } }),
    ]);

    expect([...getDeclaredSiteBuilderSections()]).toEqual([
      ["sample-promo", { plugin: "sample", kind: "section", schema: { name: "Promo", settings: [] } }],
      ["sample-promo-item", { plugin: "sample", kind: "block", schema: { name: { "en-US": "Item" }, settings: [] } }],
    ]);
  });

  it("skips a type that does not read <remote name>-<lowercase words>, and keeps the rest", () => {
    declareSiteBuilderSections("sample", [
      section("promo"),
      section("sample"),
      section("sample-"),
      section("sample-Promo"),
      section("sample-promo"),
    ]);

    expect([...getDeclaredSiteBuilderSections().keys()]).toEqual(["sample-promo"]);
    expect(loggerWarnMock).toHaveBeenCalledWith(
      '[MF] "sample" declares Site Builder section "promo", whose type must read "sample-<lowercase words joined by ->" - skipped',
    );
    expect(loggerWarnMock).toHaveBeenCalledTimes(4);
  });

  it("skips a type in the prefix the server keeps for the theme's own section types", () => {
    declareSiteBuilderSections("custom", [section("custom-promo")]);

    expect(getDeclaredSiteBuilderSections().size).toBe(0);
    expect(loggerWarnMock).toHaveBeenCalledWith(expect.stringContaining('must not start with "custom-"'));
  });

  it("leaves a type to the plugin that declared it first", () => {
    declareSiteBuilderSections("a", [section("a-b-promo", { schema: { name: "First", settings: [] } })]);
    declareSiteBuilderSections("a-b", [section("a-b-promo", { schema: { name: "Second", settings: [] } })]);

    expect(getDeclaredSiteBuilderSections().get("a-b-promo")).toMatchObject({ plugin: "a", schema: { name: "First" } });
    expect(loggerWarnMock).toHaveBeenCalledWith(
      '[MF] "a-b" declares Site Builder section "a-b-promo", already declared by "a" - skipped',
    );
  });

  it.each([
    ["no type", { kind: "section", schema: { name: "P", settings: [] } }],
    ["an unknown kind", { type: "sample-p", kind: "widget", schema: { name: "P", settings: [] } }],
    ["no schema", { type: "sample-p", kind: "section" }],
    ["a blank name", { type: "sample-p", kind: "section", schema: { name: " ", settings: [] } }],
    [
      "a blank name in one language",
      { type: "sample-p", kind: "section", schema: { name: { "en-US": "" }, settings: [] } },
    ],
    [
      "a name per language with no region",
      { type: "sample-p", kind: "section", schema: { name: { en: "P" }, settings: [] } },
    ],
    ["settings that are not a list", { type: "sample-p", kind: "section", schema: { name: "P", settings: {} } }],
    ["a setting that is not an object", { type: "sample-p", kind: "section", schema: { name: "P", settings: [1] } }],
    [
      "target templates that are not a list",
      { type: "sample-p", kind: "section", schema: { name: "P", settings: [], targetTemplates: 5 } },
    ],
    [
      "blocks that are not a list",
      { type: "sample-p", kind: "section", schema: { name: "P", settings: [], blocks: "x" } },
    ],
    [
      "shared schemas that are not a list",
      { type: "sample-p", kind: "section", schema: { name: "P", settings: [], includeShared: "title" } },
    ],
    [
      "a label longer than the server takes",
      {
        type: "sample-p",
        kind: "section",
        schema: { name: "P", settings: [{ type: "paragraph", label: "x".repeat(257) }] },
      },
    ],
    ["the theme's own mark", { type: "sample-p", kind: "section", schema: { name: "P", settings: [], custom: true } }],
    ["a header group", { type: "sample-p", kind: "section", schema: { name: "P", settings: [], groups: ["header"] } }],
  ])("throws on an entry with %s, declaring none of the plugin's types", (_, entry) => {
    expect(() =>
      declareSiteBuilderSections("sample", [section("sample-ok"), entry as ISiteBuilderSectionContributionType]),
    ).toThrow(/malformed Site Builder section/);
    expect(getDeclaredSiteBuilderSections().size).toBe(0);
  });

  it("declares nothing when the plugin declares no sections", () => {
    declareSiteBuilderSections("sample", undefined);

    expect(getDeclaredSiteBuilderSections().size).toBe(0);
  });
});

describe("withdrawSiteBuilderSections", () => {
  beforeEach(() => {
    resetDeclaredSiteBuilderSections();
  });

  it("withdraws one plugin's types and keeps the others'", () => {
    declareSiteBuilderSections("sample", [section("sample-promo")]);
    declareSiteBuilderSections("other", [section("other-promo")]);

    withdrawSiteBuilderSections("sample");

    expect([...getDeclaredSiteBuilderSections().keys()]).toEqual(["other-promo"]);
  });
});
