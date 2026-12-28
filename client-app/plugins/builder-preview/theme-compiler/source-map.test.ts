import { describe, expect, it } from "vitest";
import { createSourceLookup } from "./source-map";

describe("createSourceLookup", () => {
  // Generated line 1: column 1 comes from line 1 of a.scss, column 5 from line 2 of it. Line 3: column 5, from b.scss.
  const lookup = createSourceLookup({ sources: ["a.scss", "b.scss"], mappings: "AAAA,IACA;;ICAA" });

  it.each([
    ["at a segment's start", 1, 5, { source: "a.scss", line: 2 }],
    ["past the last segment", 1, 9, { source: "a.scss", line: 2 }],
    ["between two segments, from the one before", 1, 4, { source: "a.scss", line: 1 }],
    ["before a line's first segment, from that one", 3, 1, { source: "b.scss", line: 2 }],
    ["on a line without segments", 2, 1, undefined],
  ])("finds the source %s", (_case, line, column, expected) => {
    expect(lookup(line, column)).toEqual(expected);
  });
});
