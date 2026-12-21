// The steps of Tailwind's PostCSS plugin the theme compiler runs itself; a theme may not use `@tailwind`.

declare module "tailwindcss/lib/lib/normalizeTailwindDirectives.js" {
  import type { Root } from "postcss";

  export default function normalizeTailwindDirectives(root: Root): {
    tailwindDirectives: Set<string>;
    applyDirectives: Set<unknown>;
  };
}

declare module "tailwindcss/lib/lib/setupContextUtils.js" {
  import type { Root } from "postcss";

  export function createContext(config: object, changedContent: unknown[], root: Root): object;
}

declare module "tailwindcss/lib/lib/partitionApplyAtRules.js" {
  import type { Root } from "postcss";

  export default function partitionApplyAtRules(): (root: Root) => void;
}

declare module "tailwindcss/lib/lib/expandApplyAtRules.js" {
  import type { Root } from "postcss";

  export default function expandApplyAtRules(context: object): (root: Root) => void;
}

declare module "tailwindcss/lib/lib/evaluateTailwindFunctions.js" {
  import type { Root } from "postcss";

  export default function evaluateTailwindFunctions(context: object): (root: Root) => void;
}

declare module "tailwindcss/lib/lib/substituteScreenAtRules.js" {
  import type { Root } from "postcss";

  export default function substituteScreenAtRules(context: object): (root: Root) => void;
}

declare module "tailwindcss/lib/lib/resolveDefaultsAtRules.js" {
  import type { Root } from "postcss";

  export default function resolveDefaultsAtRules(context: object): (root: Root) => void;
}

declare module "tailwindcss/lib/lib/collapseAdjacentRules.js" {
  import type { Root } from "postcss";

  export default function collapseAdjacentRules(): (root: Root) => void;
}

declare module "tailwindcss/lib/lib/collapseDuplicateDeclarations.js" {
  import type { Root } from "postcss";

  export default function collapseDuplicateDeclarations(): (root: Root) => void;
}
