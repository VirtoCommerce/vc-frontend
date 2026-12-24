import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope } from "vue";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { setupThemeDesign } from "./design";
import { publishTheme } from "./published-theme.mock";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { StoreResponseType } from "@/core/api/graphql/types";
import type { EffectScope } from "vue";

const { loadDesignChunk, loadDesignFonts } = vi.hoisted(() => ({
  loadDesignChunk: vi.fn<(name: string) => Promise<boolean>>(),
  loadDesignFonts: vi.fn(),
}));

vi.mock("@/core/utilities/design", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  DESIGN_NAMES: ["soft", "aurora"],
  loadDesignChunk,
  loadDesignFonts,
}));

describe("setupThemeDesign with a bundled design the theme picks", () => {
  let scope: EffectScope;

  async function setup(bundledDesign: string): Promise<void> {
    document.documentElement.dataset.design = bundledDesign;
    scope = effectScope();
    await scope.run(() => setupThemeDesign(bundledDesign, () => false));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    useThemeContext().setThemeContext({ id: "test-store", settings: {} } as unknown as StoreResponseType);
    publishTheme({ design: { name: "aurora", fonts: [] } });
  });

  afterEach(() => {
    scope.stop();
    useThemeSnapshot().setPublished(null);
    useThemeSnapshot().setShownDesign(undefined);
  });

  it("shows it with its fonts once its styles are in", async () => {
    loadDesignChunk.mockResolvedValue(true);

    await setup("soft");

    expect(document.documentElement.dataset.design).toBe("aurora");
    expect(loadDesignFonts).toHaveBeenCalledExactlyOnceWith("aurora");
  });

  it("keeps the storefront's design and fonts when its styles fail to load", async () => {
    loadDesignChunk.mockImplementation(async (name) => name !== "aurora");

    await setup("soft");

    expect(document.documentElement.dataset.design).toBe("soft");
    expect(loadDesignFonts).not.toHaveBeenCalled();
  });

  it("shows classic when an own design gives way and no styles load", async () => {
    loadDesignChunk.mockResolvedValue(false);
    useThemeSnapshot().setShownDesign({ name: "sb-ocean", css: "", fonts: [], preset: { light: {} } });

    await setup("soft");

    expect(document.documentElement.dataset.design).toBe("classic");
  });
});
