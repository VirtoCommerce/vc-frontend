import { afterEach, describe, expect, it, vi } from "vitest";
import { Logger } from "./logger";
import { createSvgLoaders, loadSanitizedSvg } from "./svg-loader";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("svg-loader", () => {
  it("logs a failed fetch once, however many loads wait on it", async () => {
    const error = vi.spyOn(Logger, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    const loader = createSvgLoaders({ "../images/orders.svg": "/assets/orders.svg" }, "drawing").get("orders");

    const results = await Promise.all([
      loadSanitizedSvg(loader, "orders", "drawing"),
      loadSanitizedSvg(loader, "orders", "drawing"),
    ]);

    expect(results).toEqual(["", ""]);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]?.[0]).toBe("Failed to load drawing: orders");
  });

  it("logs a named file it has no loader for", async () => {
    const error = vi.spyOn(Logger, "error").mockImplementation(() => undefined);

    expect(await loadSanitizedSvg(undefined, "missing", "drawing")).toBe("");
    expect(await loadSanitizedSvg(undefined, undefined, "drawing")).toBe("");
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("Failed to load drawing: missing");
  });
});
