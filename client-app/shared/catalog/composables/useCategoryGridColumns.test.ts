import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { getRowAlignedPageSize, provideCategoryGridColumns, useCategoryGridColumns } from "./useCategoryGridColumns";
import type { Ref } from "vue";

describe("getRowAlignedPageSize", () => {
  it.each([
    [1, 16],
    [2, 16],
    [3, 18],
    [4, 16],
    [5, 20],
    [6, 18],
  ])("rounds 16 cards up to whole rows of %i", (columns, pageSize) => {
    expect(getRowAlignedPageSize(16, columns)).toBe(pageSize);
  });

  it.each([0, -2, Number.NaN])("counts %s columns as one", (columns) => {
    expect(getRowAlignedPageSize(15, columns)).toBe(15);
  });

  it("counts whole columns of a fractional count", () => {
    expect(getRowAlignedPageSize(15, 2.5)).toBe(16);
  });
});

describe("useCategoryGridColumns", () => {
  function mountPage() {
    let provided: Ref<number> | undefined;
    let injected: Ref<number> | undefined;

    const Listing = defineComponent({
      setup() {
        injected = useCategoryGridColumns();
        return () => null;
      },
    });

    const Page = defineComponent({
      setup() {
        provided = provideCategoryGridColumns();
        return () => h(Listing);
      },
    });

    mount(Page);

    return { provided, injected };
  }

  it("gives the listing the page's count, one column until the listing reads its grid", () => {
    const { provided, injected } = mountPage();

    expect(provided?.value).toBe(1);
    expect(injected).toBe(provided);
  });

  it("gives a listing outside a category page nothing to report to", () => {
    let injected: Ref<number> | undefined = undefined;

    mount(
      defineComponent({
        setup() {
          injected = useCategoryGridColumns();
          return () => null;
        },
      }),
    );

    expect(injected).toBeUndefined();
  });
});
