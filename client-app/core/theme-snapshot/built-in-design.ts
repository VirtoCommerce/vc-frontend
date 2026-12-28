import { isRecord } from "@/core/utilities/common";
import { isThemeName } from "@/core/utilities/design/theme-folder";
import type { IThemeBuiltInDesign } from "./types";

/**
 * A bundled design picked by name: a name that is not a theme's own, no CSS (a `null` one too, as a backend may
 * write it). Whether the name is bundled is the switch's call.
 */
export function toBuiltInDesign(value: unknown): IThemeBuiltInDesign | undefined {
  if (
    !isRecord(value) ||
    typeof value.name !== "string" ||
    value.name === "" ||
    isThemeName(value.name) ||
    (value.css ?? undefined) !== undefined ||
    (value.cssUrl ?? undefined) !== undefined
  ) {
    return undefined;
  }

  return { name: value.name, fonts: [] };
}

/**
 * The designer's draft design: a bundled one it picks, `null` for the storefront's own, otherwise `undefined` — an own
 * design shows from the sources the designer sends, not from the draft.
 */
export function readDraftDesign(value: unknown): IThemeBuiltInDesign | null | undefined {
  return value === null ? null : toBuiltInDesign(value);
}
