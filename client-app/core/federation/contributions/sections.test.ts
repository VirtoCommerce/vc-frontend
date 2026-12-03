import { beforeEach, describe, expect, it, vi } from "vitest";
import { declareSections, getDeclaredSections, resetDeclaredSections, withdrawSections } from "./sections";
import type { ISectionContributionType } from "./types";

const { loggerWarnMock } = vi.hoisted(() => ({ loggerWarnMock: vi.fn() }));

vi.mock("@/core/utilities", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Logger: { warn: loggerWarnMock, error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

function section(type: string, overrides: Partial<ISectionContributionType> = {}): ISectionContributionType {
  return { type, kind: "section", schema: { name: "Promo", settings: [] }, ...overrides };
}

describe("declareSections", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetDeclaredSections();
  });

  it("declares a plugin's section and block types under their own type", () => {
    declareSections("sample", [
      section("sample-promo"),
      section("sample-promo-item", { kind: "block", schema: { name: { en: "Item" }, settings: [] } }),
    ]);

    expect([...getDeclaredSections()]).toEqual([
      ["sample-promo", { plugin: "sample", kind: "section", schema: { name: "Promo", settings: [] } }],
      ["sample-promo-item", { plugin: "sample", kind: "block", schema: { name: { en: "Item" }, settings: [] } }],
    ]);
  });

  it("skips a type that does not start with the plugin's remote name, and keeps the rest", () => {
    declareSections("sample", [section("promo"), section("sample"), section("sample-"), section("sample-promo")]);

    expect([...getDeclaredSections().keys()]).toEqual(["sample-promo"]);
    expect(loggerWarnMock).toHaveBeenCalledWith(
      '[MF] "sample" declares section "promo", which does not start with "sample-" - skipped',
    );
    expect(loggerWarnMock).toHaveBeenCalledTimes(3);
  });

  it("skips a type in the prefix the server keeps for the theme's own section types", () => {
    declareSections("custom", [section("custom-promo")]);

    expect(getDeclaredSections().size).toBe(0);
    expect(loggerWarnMock).toHaveBeenCalledWith(expect.stringContaining('starts with "custom-"'));
  });

  it("leaves a type to the plugin that declared it first", () => {
    declareSections("a", [section("a-b-promo", { schema: { name: "First", settings: [] } })]);
    declareSections("a-b", [section("a-b-promo", { schema: { name: "Second", settings: [] } })]);

    expect(getDeclaredSections().get("a-b-promo")).toMatchObject({ plugin: "a", schema: { name: "First" } });
    expect(loggerWarnMock).toHaveBeenCalledWith(
      '[MF] "a-b" declares section "a-b-promo", already declared by "a" - skipped',
    );
  });

  it.each([
    ["no type", { kind: "section", schema: { name: "P", settings: [] } }],
    ["an unknown kind", { type: "sample-p", kind: "widget", schema: { name: "P", settings: [] } }],
    ["no schema", { type: "sample-p", kind: "section" }],
    ["a blank name", { type: "sample-p", kind: "section", schema: { name: " ", settings: [] } }],
    ["a blank name in one language", { type: "sample-p", kind: "section", schema: { name: { en: "" }, settings: [] } }],
    ["settings that are not a list", { type: "sample-p", kind: "section", schema: { name: "P", settings: {} } }],
    ["a setting that is not an object", { type: "sample-p", kind: "section", schema: { name: "P", settings: [1] } }],
  ])("throws on an entry with %s, declaring none of the plugin's types", (_, entry) => {
    expect(() => declareSections("sample", [section("sample-ok"), entry as ISectionContributionType])).toThrow(
      /malformed section/,
    );
    expect(getDeclaredSections().size).toBe(0);
  });

  it("declares nothing when the plugin declares no sections", () => {
    declareSections("sample", undefined);

    expect(getDeclaredSections().size).toBe(0);
  });
});

describe("withdrawSections", () => {
  beforeEach(() => {
    resetDeclaredSections();
  });

  it("withdraws one plugin's types and keeps the others'", () => {
    declareSections("sample", [section("sample-promo")]);
    declareSections("other", [section("other-promo")]);

    withdrawSections("sample");

    expect([...getDeclaredSections().keys()]).toEqual(["other-promo"]);
  });
});
