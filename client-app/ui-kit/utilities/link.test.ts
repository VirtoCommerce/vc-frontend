import { describe, expect, it } from "vitest";
import { getLinkRel } from "./link";

describe("getLinkRel", () => {
  it("returns noopener noreferrer for a new tab", () => {
    expect(getLinkRel("_blank")).toBe("noopener noreferrer");
  });

  it("returns undefined for the same tab or no target", () => {
    expect(getLinkRel("_self")).toBeUndefined();
    expect(getLinkRel()).toBeUndefined();
  });
});
