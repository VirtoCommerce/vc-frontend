import { describe, expect, it } from "vitest";
import { formatDiscountPercent } from "./discount";

describe("formatDiscountPercent", () => {
  it.each([
    { fraction: 0.05, expected: "5%" },
    { fraction: 0.2, expected: "20%" },
    { fraction: 0.126, expected: "13%" },
    { fraction: 1, expected: "100%" },
  ])("formats $fraction as $expected", ({ fraction, expected }) => {
    expect(formatDiscountPercent(fraction)).toBe(expected);
  });

  it.each([0, 0.049, -0.1])("returns undefined for %s", (fraction) => {
    expect(formatDiscountPercent(fraction)).toBeUndefined();
  });
});
