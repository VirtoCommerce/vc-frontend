// The steps of Tailwind's PostCSS plugin the theme compiler runs itself; a theme may not use `@tailwind`.

declare module "tailwindcss/lib/lib/normalizeTailwindDirectives.js" {
  import type { Root } from "postcss";

  function normalizeTailwindDirectives(root: Root): {
    tailwindDirectives: Set<string>;
    applyDirectives: Set<unknown>;
  };

  export = normalizeTailwindDirectives;
}

declare module "tailwindcss/lib/lib/setupContextUtils.js" {
  import type { Root } from "postcss";

  export function createContext(config: object, changedContent: unknown[], root: Root): object;
}

declare module "tailwindcss/lib/lib/partitionApplyAtRules.js" {
  import type { Root } from "postcss";

  function partitionApplyAtRules(): (root: Root) => void;

  export = partitionApplyAtRules;
}

declare module "tailwindcss/lib/lib/expandApplyAtRules.js" {
  import type { Root } from "postcss";

  function expandApplyAtRules(context: object): (root: Root) => void;

  export = expandApplyAtRules;
}

declare module "tailwindcss/lib/lib/evaluateTailwindFunctions.js" {
  import type { Root } from "postcss";

  function evaluateTailwindFunctions(context: object): (root: Root) => void;

  export = evaluateTailwindFunctions;
}

declare module "tailwindcss/lib/lib/substituteScreenAtRules.js" {
  import type { Root } from "postcss";

  function substituteScreenAtRules(context: object): (root: Root) => void;

  export = substituteScreenAtRules;
}

declare module "tailwindcss/lib/lib/resolveDefaultsAtRules.js" {
  import type { Root } from "postcss";

  function resolveDefaultsAtRules(context: object): (root: Root) => void;

  export = resolveDefaultsAtRules;
}

declare module "tailwindcss/lib/lib/collapseAdjacentRules.js" {
  import type { Root } from "postcss";

  function collapseAdjacentRules(): (root: Root) => void;

  export = collapseAdjacentRules;
}

declare module "tailwindcss/lib/lib/collapseDuplicateDeclarations.js" {
  import type { Root } from "postcss";

  function collapseDuplicateDeclarations(): (root: Root) => void;

  export = collapseDuplicateDeclarations;
}
