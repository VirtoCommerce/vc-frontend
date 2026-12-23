import { beforeEach, describe, expect, it, vi } from "vitest";
import { MODULE_ID, SESSION_TIMEOUT_KEY } from "./constants";
import { getSessionTimeoutMs } from "./session-timeout";

const MINUTE_MS = 60_000;

const hoisted = vi.hoisted(() => ({ settings: new Map<string, unknown>() }));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: (moduleId: string) => ({
    getSettingValue: (name: string) => hoisted.settings.get(`${moduleId}/${name}`),
  }),
}));

function setTimeoutSetting(value: unknown): void {
  hoisted.settings.set(`${MODULE_ID}/${SESSION_TIMEOUT_KEY}`, value);
}

describe("getSessionTimeoutMs", () => {
  beforeEach(() => {
    hoisted.settings.clear();
  });

  it("is what the store sets, as it is set now", () => {
    setTimeoutSetting(45);
    expect(getSessionTimeoutMs()).toBe(45 * MINUTE_MS);

    setTimeoutSetting(1);
    expect(getSessionTimeoutMs()).toBe(MINUTE_MS);
  });

  it("is 30 minutes for a backend without the setting", () => {
    expect(getSessionTimeoutMs()).toBe(30 * MINUTE_MS);
  });

  it.each([null, "45", "", true])("is 30 minutes for %j, which is not a number", (value) => {
    setTimeoutSetting(value);

    expect(getSessionTimeoutMs()).toBe(30 * MINUTE_MS);
  });

  it.each([0, -1, -30])("never passes for %d", (value) => {
    setTimeoutSetting(value);

    expect(getSessionTimeoutMs()).toBe(Infinity);
  });
});
