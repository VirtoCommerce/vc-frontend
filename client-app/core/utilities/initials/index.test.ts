// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getInitials } from "./index";

describe("getInitials", () => {
  it.each([
    ["the first and the last name", { firstName: "ann", lastName: "lee", fullName: "Other Name" }, "AL"],
    [
      "the full name when one of them is missing",
      { firstName: "cher", lastName: "", fullName: "Cher Sarkisian" },
      "CS",
    ],
    ["the first and the last word of a full name", { fullName: "bob van Dyk" }, "BD"],
    ["a full name with a hyphen inside a word", { fullName: "Smith Anne-Marie" }, "SA"],
    ["a one-word name", { fullName: "Cher" }, "C"],
    ["a login split on a hyphen", { userName: "john-doe" }, "JD"],
    ["an email login up to its @", { userName: "anne@example.com" }, "A"],
    ["a letter outside the BMP", { fullName: "𐐨x" }, "𐐀"],
  ])("takes %s", (_, source, expected) => {
    expect(getInitials(source)).toBe(expected);
  });

  it.each([{}, { firstName: "", lastName: "", fullName: "" }, { userName: "12345" }])("finds none in %o", (source) => {
    expect(getInitials(source)).toBe("");
  });
});
