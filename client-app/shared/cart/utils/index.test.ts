// @vitest-environment node
import { describe, it, expect } from "vitest";
import { ValidationErrorObjectType } from "@/core/enums";
import { isAddedToCart, isSameCouponCode } from "./index";
import type { ShortCartFragment } from "@/core/api/graphql/types";

describe("isSameCouponCode", () => {
  it.each([
    ["SAVE10", "save10"],
    ["save10", " SAVE10 "],
    [" save10 ", "save10"],
  ])("matches %s and %s", (code, otherCode) => {
    expect(isSameCouponCode(code, otherCode)).toBe(true);
  });

  it("does not match different codes", () => {
    expect(isSameCouponCode("SAVE10", "SAVE20")).toBe(false);
  });

  // Callers rely on this to drop their own `!!code` guards: a card with no code must never be
  // reported as applied, errored or loading.
  it.each([
    [undefined, undefined],
    [undefined, "save10"],
    ["save10", undefined],
    ["", ""],
    ["   ", "   "],
  ])("treats a blank code as matching nothing (%s, %s)", (code, otherCode) => {
    expect(isSameCouponCode(code, otherCode)).toBe(false);
  });
});

describe("isAddedToCart", () => {
  type AnsweredCartType = Pick<ShortCartFragment, "items" | "validationErrors">;

  function cartWith(productIds: string[], validationErrors: AnsweredCartType["validationErrors"] = []) {
    return { items: productIds.map((productId) => ({ productId, quantity: 1 })), validationErrors } as AnsweredCartType;
  }

  it("is true for a product in the cart, whatever is wrong with other products and with its line", () => {
    expect(isAddedToCart(cartWith(["product-1"]), "product-1")).toBe(true);
    expect(
      isAddedToCart(
        cartWith(
          ["product-1"],
          [
            { objectType: ValidationErrorObjectType.CatalogProduct, objectId: "product-2" },
            { objectType: ValidationErrorObjectType.LineItem, objectId: "product-1" },
          ],
        ),
        "product-1",
      ),
    ).toBe(true);
  });

  it("is false for a product the cart refused, also when the cart had it already", () => {
    const refusal = { objectType: ValidationErrorObjectType.CatalogProduct, objectId: "product-1" };

    expect(isAddedToCart(cartWith([], [refusal]), "product-1")).toBe(false);
    expect(isAddedToCart(cartWith(["product-1"], [refusal]), "product-1")).toBe(false);
  });

  // As the platform refuses a configurable product added without its required options.
  it("is false for a product that is not in the cart, though no error names it", () => {
    const refusal = { objectType: ValidationErrorObjectType.LineItem, errorCode: "CONFIGURATION_SECTION_REQUIRED" };

    expect(isAddedToCart(cartWith(["product-2"], [refusal]), "product-1")).toBe(false);
    expect(isAddedToCart(cartWith(["product-1"], [refusal]), "product-1", cartWith(["product-1"]))).toBe(false);
  });

  it("is true for more of a product the cart had already, also on a line of another configuration", () => {
    const [previousCart, more] = [2, 3].map((quantity) => ({
      ...cartWith([]),
      items: [{ id: "line-1", productId: "product-1", sku: "SKU-1", currencyCode: "USD", quantity }],
    }));

    expect(isAddedToCart(more, "product-1", previousCart)).toBe(true);
    expect(isAddedToCart(cartWith(["product-1", "product-1"]), "product-1", cartWith(["product-1"]))).toBe(true);
  });

  it("is false when the addition answered with no cart", () => {
    expect(isAddedToCart(undefined, "product-1")).toBe(false);
  });
});
