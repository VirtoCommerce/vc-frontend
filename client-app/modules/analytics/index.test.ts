import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ENABLED_KEY } from "./constants";
import type { InitOptionsType } from "./types";

const hoisted = vi.hoisted(() => ({
  startTrackerMock: vi.fn(),
  errorMock: vi.fn(),
  ignoreChunkLoadFailureMock: vi.fn(),
  enabledKeys: new Set<string>(),
  isDevelopment: false,
  isChunkBroken: false,
}));

vi.mock("./tracker", () => ({
  get startTracker() {
    if (hoisted.isChunkBroken) {
      throw new Error("chunk not loaded");
    }
    return hoisted.startTrackerMock;
  },
}));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ isEnabled: (key: string) => hoisted.enabledKeys.has(key) }),
}));

vi.mock("@/core/constants", () => ({
  get IS_DEVELOPMENT() {
    return hoisted.isDevelopment;
  },
}));

vi.mock("@/core/utilities/logger", () => ({
  Logger: { error: hoisted.errorMock },
}));

vi.mock("@/core/utilities/optional-chunk", () => ({
  ignoreChunkLoadFailure: hoisted.ignoreChunkLoadFailureMock,
}));

const { init } = await import("./index");

function buildRouter() {
  return createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { template: "<div />" } }] });
}

describe("init", () => {
  beforeEach(() => {
    hoisted.startTrackerMock.mockReset();
    hoisted.errorMock.mockReset();
    hoisted.ignoreChunkLoadFailureMock.mockReset();
    hoisted.enabledKeys.clear();
    hoisted.enabledKeys.add(ENABLED_KEY);
    hoisted.isDevelopment = false;
    hoisted.isChunkBroken = false;
  });

  it("starts nothing while the store has analytics off", async () => {
    hoisted.enabledKeys.clear();

    init(buildRouter());
    await vi.dynamicImportSettled();

    expect(hoisted.startTrackerMock).not.toHaveBeenCalled();
  });

  it("starts nothing in development mode", async () => {
    hoisted.isDevelopment = true;

    init(buildRouter());
    await vi.dynamicImportSettled();

    expect(hoisted.startTrackerMock).not.toHaveBeenCalled();
  });

  it("starts the tracker with the options it was given when the store has analytics on", async () => {
    const router = buildRouter();
    const options: InitOptionsType = { extraEvents: { begin_checkout: {} }, gates: [() => true] };

    init(router, options);
    await vi.dynamicImportSettled();

    expect(hoisted.startTrackerMock).toHaveBeenCalledExactlyOnceWith(router, options);
  });

  it("logs a tracker that cannot load and leaves the failure to nobody else", async () => {
    hoisted.isChunkBroken = true;

    init(buildRouter());
    await vi.dynamicImportSettled();

    expect(hoisted.ignoreChunkLoadFailureMock).toHaveBeenCalledWith(
      expect.objectContaining({ message: "chunk not loaded" }),
    );
    expect(hoisted.errorMock).toHaveBeenCalledTimes(1);
  });
});
