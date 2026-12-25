import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "./logger";
import { createWarnOnce } from "./warn-once";

describe("createWarnOnce", () => {
  beforeEach(() => {
    vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs each message once through the kit's Logger", () => {
    const warnOnce = createWarnOnce();

    warnOnce("first");
    warnOnce("first");
    warnOnce("second");

    expect(vi.mocked(Logger.warn).mock.calls).toEqual([["first"], ["second"]]);
  });

  it("counts separately for each instance", () => {
    createWarnOnce()("first");
    createWarnOnce()("first");

    expect(Logger.warn).toHaveBeenCalledTimes(2);
  });
});
