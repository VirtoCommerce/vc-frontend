import postcss from "postcss";
import collapseAdjacentRules from "tailwindcss/lib/lib/collapseAdjacentRules.js";
import collapseDuplicateDeclarations from "tailwindcss/lib/lib/collapseDuplicateDeclarations.js";
import evaluateTailwindFunctions from "tailwindcss/lib/lib/evaluateTailwindFunctions.js";
import expandApplyAtRules from "tailwindcss/lib/lib/expandApplyAtRules.js";
import normalizeTailwindDirectives from "tailwindcss/lib/lib/normalizeTailwindDirectives.js";
import partitionApplyAtRules from "tailwindcss/lib/lib/partitionApplyAtRules.js";
import resolveDefaultsAtRules from "tailwindcss/lib/lib/resolveDefaultsAtRules.js";
import { createContext } from "tailwindcss/lib/lib/setupContextUtils.js";
import substituteScreenAtRules from "tailwindcss/lib/lib/substituteScreenAtRules.js";
import resolveConfig from "tailwindcss/resolveConfig.js";
import { uiKitPreset } from "@/ui-kit/tailwind-preset";
import type { Root } from "postcss";

/**
 * The storefront's Tailwind config as `tailwind.config.ts` builds it: the kit's preset and the config's `extend`.
 * Without tw-elements' plugin, whose classes no design applies, and without preflight, which the storefront ships.
 */
const config = resolveConfig({
  presets: [uiKitPreset],
  theme: { extend: __SB_THEME_FACTS__.tailwindExtend },
  content: [{ raw: "" }],
  corePlugins: { preflight: false },
});

let context: object | undefined;

export function getDropShadows(): Record<string, string | string[]> {
  return (config.theme as { dropShadow: Record<string, string | string[]> }).dropShadow;
}

/**
 * Tailwind's plugin without `@tailwind`: `@apply`, `theme()`, `screen()` and `@screen` resolve as in the storefront's
 * own styles. A theme writes no utilities of its own, so the context is made once and kept.
 */
export function applyTailwind(root: Root): void {
  const { tailwindDirectives } = normalizeTailwindDirectives(root);

  if (tailwindDirectives.size) {
    throw new Error("@tailwind is not allowed in a theme: the storefront ships Tailwind's layers itself");
  }

  context ??= createContext(config, [], postcss.root());

  partitionApplyAtRules()(root);
  expandApplyAtRules(context)(root);
  evaluateTailwindFunctions(context)(root);
  substituteScreenAtRules(context)(root);
  resolveDefaultsAtRules(context)(root);
  collapseAdjacentRules()(root);
  collapseDuplicateDeclarations()(root);
}
