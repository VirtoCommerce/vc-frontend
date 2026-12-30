import { describe, expect, it } from "vitest";
import { isBuyerShownInOrders, sumUnits } from "./index";

describe("isBuyerShownInOrders", () => {
  it("names the buyer in all orders and not in my orders", () => {
    expect(isBuyerShownInOrders("organization")).toBe(true);
    expect(isBuyerShownInOrders("private")).toBe(false);
  });
});

describe("sumUnits", () => {
  it("adds up the quantities", () => {
    expect(sumUnits([{ quantity: 2 }, { quantity: 5 }])).toBe(7);
    expect(sumUnits([])).toBe(0);
  });
});
