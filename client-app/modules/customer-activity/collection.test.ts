import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { acceptExtraEvents, addExtraEvents, createCollectionGate } from "./collection";
import { COLLECTED_EVENTS, SERVER_EVENT_NAMES } from "./constants";
import type { Product } from "@/core/api/graphql/types";

const hoisted = vi.hoisted(() => ({
  warnMock: vi.fn(),
  errorMock: vi.fn(),
  captureMock: vi.fn(),
}));

vi.mock("@/core/utilities/logger", () => ({
  Logger: { warn: hoisted.warnMock, error: hoisted.errorMock },
}));

beforeEach(() => {
  hoisted.warnMock.mockReset();
  hoisted.errorMock.mockReset();
  hoisted.captureMock.mockReset();
});

describe("acceptExtraEvents", () => {
  it("keeps every name the backend stores, the longest and the `$` prefix included", () => {
    const longest = `q${"x".repeat(62)}`;
    const quoteRequested = { signUp: () => ({}) };

    const accepted = acceptExtraEvents({ quote_requested: quoteRequested, [longest]: {}, $custom_view: {} });

    expect(accepted).toEqual({ quote_requested: quoteRequested, [longest]: {}, $custom_view: {} });
    expect(hoisted.warnMock).not.toHaveBeenCalled();
  });

  it("accepts nothing when there are no extra events", () => {
    expect(acceptExtraEvents()).toEqual({});
  });

  it.each(["Quote_requested", "1st_visit", "quote-requested", "quote requested", "", `q${"x".repeat(63)}`, "$$x"])(
    "leaves out %j, a name the backend drops, with a warning",
    (name) => {
      expect(acceptExtraEvents({ [name]: {}, quote_requested: {} })).toEqual({ quote_requested: {} });
      expect(hoisted.warnMock).toHaveBeenCalledTimes(1);
    },
  );

  it.each([...COLLECTED_EVENTS])("leaves out %s, which the module collects itself, with a warning", (name) => {
    expect(acceptExtraEvents({ [name]: { signUp: () => ({}) } })).toEqual({});
    expect(hoisted.warnMock).toHaveBeenCalledTimes(1);
  });

  it("ignores, with a warning, a handler for a name the mapping already sends on that bus event, and keeps the name", () => {
    const placeOrder = () => ({});

    const accepted = acceptExtraEvents({ begin_checkout: { beginCheckout: () => ({}), placeOrder } });

    expect(accepted).toEqual({ begin_checkout: { placeOrder } });
    expect(hoisted.warnMock).toHaveBeenCalledTimes(1);
  });

  it.each([...SERVER_EVENT_NAMES].flatMap((name) => [name, `$${name}`]))(
    "leaves out %s, which the platform records itself, with a warning",
    (name) => {
      expect(acceptExtraEvents({ [name]: {} })).toEqual({});
      expect(hoisted.warnMock).toHaveBeenCalledTimes(1);
    },
  );
});

describe("createCollectionGate", () => {
  it("is open without gates", () => {
    expect(createCollectionGate()()).toBe(true);
    expect(createCollectionGate([])()).toBe(true);
  });

  it("is closed while any gate says no, and asks them again every time", () => {
    const isTermsAccepted = ref(false);
    let isStaff = true;
    const isCollecting = createCollectionGate([() => isTermsAccepted.value, () => !isStaff]);

    expect(isCollecting()).toBe(false);

    isTermsAccepted.value = true;

    expect(isCollecting()).toBe(false);

    isStaff = false;

    expect(isCollecting()).toBe(true);
  });

  it("counts a gate that throws as closed", () => {
    const isCollecting = createCollectionGate([
      () => {
        throw new Error("user is missing");
      },
    ]);

    expect(isCollecting()).toBe(false);
    expect(hoisted.errorMock).toHaveBeenCalledTimes(1);
  });
});

describe("addExtraEvents", () => {
  const product = { code: "SKU-1" } as Product;

  it("sends an extra event for each of its bus events, with the properties they map to", async () => {
    const search = vi.fn();

    const events = addExtraEvents(
      { search },
      { account_created: { signUp: (method) => ({ method }) } },
      hoisted.captureMock,
    );
    await events.signUp?.("password");

    expect(hoisted.captureMock).toHaveBeenCalledWith("account_created", { method: "password" });
    expect(events.search).toBe(search);
  });

  it("runs the module's own handler and every extra event of the same bus event", async () => {
    const viewItem = vi.fn();

    const events = addExtraEvents(
      { viewItem },
      {
        product_seen: { viewItem: (item) => ({ item_id: item.code }) },
        catalog_browsed: { viewItem: () => ({}) },
      },
      hoisted.captureMock,
    );
    await events.viewItem?.(product);

    expect(viewItem).toHaveBeenCalledWith(product);
    expect(hoisted.captureMock.mock.calls).toEqual([
      ["product_seen", { item_id: "SKU-1" }],
      ["catalog_browsed", {}],
    ]);
  });

  it("still runs every handler of a bus event when one of them throws, and lets the bus see the error", () => {
    const viewItem = vi.fn();

    const events = addExtraEvents(
      { viewItem },
      {
        product_seen: {
          viewItem: () => {
            throw new Error("no code");
          },
        },
        catalog_browsed: { viewItem: () => ({}) },
      },
      hoisted.captureMock,
    );

    expect(() => events.viewItem?.(product)).toThrow("no code");
    expect(viewItem).toHaveBeenCalledTimes(1);
    expect(hoisted.captureMock.mock.calls).toEqual([["catalog_browsed", {}]]);
  });
});
