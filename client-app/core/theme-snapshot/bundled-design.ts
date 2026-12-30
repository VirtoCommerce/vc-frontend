import { isRecord } from "@/core/utilities/common";
import { isBundledDesignName } from "@/core/utilities/design/theme-folder";
import type { IThemeBundledDesign } from "./types";

/**
 * A bundled design picked by name, with no CSS (a `null` one too, as a backend may write it). Whether the storefront
 * has a design of that name is the switch's call.
 */
export function toBundledDesign(value: unknown): IThemeBundledDesign | undefined {
  if (
    !isRecord(value) ||
    !isBundledDesignName(value.name) ||
    (value.css ?? undefined) !== undefined ||
    (value.cssUrl ?? undefined) !== undefined
  ) {
    return undefined;
  }

  return { name: value.name, fonts: [] };
}

/**
 * The draft's design: a bundled one it picks, `null` for the storefront's default, otherwise `undefined`: an own
 * design shows from the sources the designer sends, not from the draft.
 */
export function readDraftDesign(value: unknown): IThemeBundledDesign | null | undefined {
  return value === null ? null : toBundledDesign(value);
}
