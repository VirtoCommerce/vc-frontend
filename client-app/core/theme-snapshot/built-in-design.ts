import { isRecord } from "@/core/utilities/common";
import { isBundledDesignName } from "@/core/utilities/design/theme-folder";
import type { IThemeBuiltInDesign } from "./types";

/**
 * A bundled design picked by name, with no CSS (a `null` one too, as a backend may write it). Whether the storefront
 * has a design of that name is the switch's call.
 */
export function toBuiltInDesign(value: unknown): IThemeBuiltInDesign | undefined {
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
 * The draft's design: a bundled one it picks, `null` for the storefront's own, otherwise `undefined`, as an own design
 * does not come in the draft.
 */
export function readDraftDesign(value: unknown): IThemeBuiltInDesign | null | undefined {
  return value === null ? null : toBuiltInDesign(value);
}
