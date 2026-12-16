import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { SERVER_EVENT_NAMES } from "./constants";
import type { Product } from "@/core/api/graphql/types";

const hoisted = vi.hoisted(() => ({
  warnMock: vi.fn(),
  errorMock: vi.fn(),
  captureMock: vi.fn(),
}));

vi.mock("@/core/utilities/logger", () => ({
  Logger: { warn: hoisted.warnMock, error: hoisted.errorMock },
}));

// Loaded anew for every test: what is registered is global state.
let collection: typeof import("./collection");

beforeEach(async () => {
  vi.resetModules();
  hoisted.warnMock.mockReset();
  hoisted.errorMock.mockReset();
  hoisted.captureMock.mockReset();
  collection = await import("./collection");
});

describe("registerCollectedEvent", () => {
  it("collects a registered name, and still no name nobody registered", () => {
    expect(collection.isCollectedEvent("$pageview")).toBe(true);
    expect(collection.isCollectedEvent("quote_requested")).toBe(false);

    collection.registerCollectedEvent("quote_requested");

    expect(collection.isCollectedEvent("quote_requested")).toBe(true);
    expect(collection.isCollectedEvent("quote_cancelled")).toBe(false);
    expect(hoisted.warnMock).not.toHaveBeenCalled();
  });

  it("accepts the longest name and the `$` prefix the backend allows", () => {
    const longest = `q${"x".repeat(62)}`;

    collection.registerCollectedEvent(longest);
    collection.registerCollectedEvent("$custom_view");

    expect(collection.isCollectedEvent(longest)).toBe(true);
    expect(collection.isCollectedEvent("$custom_view")).toBe(true);
    expect(hoisted.warnMock).not.toHaveBeenCalled();
  });

  it.each(["Quote_requested", "1st_visit", "quote-requested", "quote requested", "", `q${"x".repeat(63)}`, "$$x"])(
    "refuses %j, a name the backend drops, with a warning",
    (name) => {
      collection.registerCollectedEvent(name);

      expect(collection.isCollectedEvent(name)).toBe(false);
      expect(hoisted.warnMock).toHaveBeenCalledTimes(1);
    },
  );

  it.each([...SERVER_EVENT_NAMES])("refuses %s, which the platform records itself, with a warning", (name) => {
    collection.registerCollectedEvent(name);

    expect(collection.isCollectedEvent(name)).toBe(false);
    expect(hoisted.warnMock).toHaveBeenCalledTimes(1);
  });

  it("sends the registered name for each of its bus events, with the properties they map to", async () => {
    const search = vi.fn();
    const events = collection.attachTrackerEvents(hoisted.captureMock, { search });

    collection.registerCollectedEvent("account_created", { signUp: (method) => ({ method }) });
    await events.signUp?.("password");

    expect(hoisted.captureMock).toHaveBeenCalledWith("account_created", { method: "password" });
    expect(events.search).toBe(search);
  });

  it("puts a handler registered before the tracker exists over the module's own", async () => {
    const viewItem = vi.fn();
    collection.registerCollectedEvent("product_seen", { viewItem: (item) => ({ item_id: item.code }) });

    const events = collection.attachTrackerEvents(hoisted.captureMock, { viewItem });
    await events.viewItem?.({ code: "SKU-1" } as Product);

    expect(hoisted.captureMock).toHaveBeenCalledWith("product_seen", { item_id: "SKU-1" });
    expect(viewItem).not.toHaveBeenCalled();
  });

  it("gives the tracker no handler for a refused name", () => {
    const signUp = vi.fn();
    const events = collection.attachTrackerEvents(hoisted.captureMock, { signUp });

    collection.registerCollectedEvent("user_registered", { signUp: (method) => ({ method }) });

    expect(events.signUp).toBe(signUp);
  });
});

describe("registerCollectionGate", () => {
  it("is open while no gate is registered", () => {
    expect(collection.isCollecting()).toBe(true);
  });

  it("is closed while any gate says no", () => {
    const isTermsAccepted = ref(false);
    const isStaff = ref(true);
    collection.registerCollectionGate(() => isTermsAccepted.value);
    collection.registerCollectionGate(() => !isStaff.value);

    expect(collection.isCollecting()).toBe(false);

    isTermsAccepted.value = true;

    expect(collection.isCollecting()).toBe(false);

    isStaff.value = false;

    expect(collection.isCollecting()).toBe(true);
  });

  it("removes a gate with the function it returns", () => {
    const removeGate = collection.registerCollectionGate(() => false);

    removeGate();

    expect(collection.isCollecting()).toBe(true);
  });

  it("counts a gate that throws as closed", () => {
    collection.registerCollectionGate(() => {
      throw new Error("user is missing");
    });

    expect(collection.isCollecting()).toBe(false);
    expect(hoisted.errorMock).toHaveBeenCalledTimes(1);
  });
});
