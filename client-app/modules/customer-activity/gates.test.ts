import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createCollectionGate } from "./gates";

const hoisted = vi.hoisted(() => ({ errorMock: vi.fn() }));

vi.mock("@/core/utilities/logger", () => ({ Logger: { error: hoisted.errorMock } }));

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
