import { describe, expect, it } from "vitest";
import { isBuyerShownInOrders } from "./index";

describe("isBuyerShownInOrders", () => {
  it("names the buyer in all orders and not in my orders", () => {
    expect(isBuyerShownInOrders("organization")).toBe(true);
    expect(isBuyerShownInOrders("private")).toBe(false);
  });
});
