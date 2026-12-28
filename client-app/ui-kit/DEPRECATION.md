# Deprecating UI-Kit Components

This guide describes the standard process for deprecating UI-Kit components (or individual props).

## Deprecating a Component

When deprecating an entire component, follow these **6 steps**:

### 1. Story file (`*.stories.ts`)

Add `tags: ["deprecated"]` for the sidebar badge and `parameters.deprecated` with a migration message for the Docs page banner.

```ts
const meta: Meta<typeof VcSelect> = {
  title: "Components/Molecules/VcSelect",
  component: VcSelect,
  tags: ["deprecated"],
  parameters: {
    deprecated: "Use VcDropdownMenu with VcInput instead. See migration guide: <link>",
  },
};
```

### 2. Index file (`atoms/index.ts` | `molecules/index.ts` | `organisms/index.ts`)

Add a JSDoc `@deprecated` comment above the export. This enables IDE strikethrough on import and triggers `sonarjs/deprecation` lint warnings.

```ts
/** @deprecated Use VcDropdownMenu instead */
export { default as VcSelect } from "./select/vc-select.vue";
```

### 3. Type declarations (`atoms/types.d.ts` | `molecules/types.d.ts` | `organisms/types.d.ts`)

Add a JSDoc `@deprecated` comment above the type in `GlobalComponents`. This enables IDE strikethrough when the component is used in `<template>`.

```ts
/** @deprecated Use VcDropdownMenu instead */
VcSelect: typeof Components.VcSelect;
```

> **Important:** Use JSDoc `/** @deprecated */`, not a regular `// @deprecated` comment. Only JSDoc triggers IDE strikethrough and `sonarjs/deprecation` lint warnings.

### 4. Component file (`*.vue`)

Add a dev-only `console.warn` in `<script setup>` **after** `defineProps`/`withDefaults` (to avoid `vue/define-macros-order` lint errors). This warns developers who run the app locally.

```ts
defineProps<IProps>();

if (import.meta.env.DEV) {
  // eslint-disable-next-line no-console
  console.warn("[VcSelect] This component is deprecated. Use VcDropdownMenu instead.");
}
```

### 5. ESLint config (`eslint.config.js`)

Add the component to `vue/no-restricted-html-elements` to prevent new usage at lint time:

```js
"vue/no-restricted-html-elements": ["warn",
  { element: "VcSelect", message: "VcSelect is deprecated. Use VcDropdownMenu instead." },
],
```

### 6. Migration guide

For significant replacements, provide a migration guide — either inline in `parameters.deprecated` or as a linked document. The guide should include before/after code examples.

## Deprecating a Prop

When deprecating an individual prop (not the whole component), update **1 file**:

### Component file (`*.vue`)

Add a dev-only `console.warn` that checks if the deprecated prop is passed:

```ts
if (import.meta.env.DEV) {
  const vnodeProps = getCurrentInstance()?.vnode.props ?? {};

  if ("isRequired" in vnodeProps) {
    // eslint-disable-next-line no-console
    console.warn("VcDateSelector: 'isRequired' prop is deprecated, use 'required' instead.");
  }
}
```

Keep backward compatibility: the component should still work with the old prop during the deprecation period.

## Deprecating a CSS Variable

A `--vc-*` custom property is public API: forks override it in `_custom.scss`, so renaming or
removing one silently changes their rendering — no build error, no lint error, no console
warning. There is no runtime hook for a custom property, so the `console.warn` the other tracks
rely on is unavailable; the alias IS the whole compatibility mechanism.

Keep the old name readable by chaining it into the fallback of the new one, and assign the
result to the component's private downstream variable rather than declaring the public name
(a declaration on the block would shadow a fork's `:root` override):

```scss
// vc-table.scss
--selected-bg-alpha: 0.08;
--selected-bg-color: var(
  --vc-table-selected-bg-color,
  var(--vc-table-selected-bg, rgb(from var(--color-primary-500) r g b / var(--selected-bg-alpha)))
);
```

Declare the chain exactly once, and have `ui-kit/styles/dark/**` override an *input* to it rather
than the property itself — an alpha, a shade, a whole colour in its own variable:

```scss
// dark/organisms/vc-table.scss
.vc-table {
  --selected-bg-alpha: 0.16;
}
```

Re-declaring the aliased property in the dark file works too, but it duplicates the chain and the
copies drift; and if the dark file declares it while the light one carries the alias, the alias is
dead in dark mode, because `html.dark .vc-table` (0,2,1) outranks `.vc-table` (0,1,0). Note the
consequence for forks either way: a `:root` override applies to both modes, so a fork wanting a
distinct dark value must override under `html.dark`.

The chain direction is the same wherever the token lives; only the assignment target differs. On
a component block it is the private downstream variable, as above. For a token declared on `:root`
in `ui-kit/styles/_ui-kit-tokens.scss`, `assets/styles/_colors.scss` or `assets/styles/main.scss` it is the canonical name
itself — `--vc-x-new: var(--vc-x-old, <the existing --color-vc-* key and palette fallback>)` — which
keeps a fork's override of either name live. Never point the deprecated name at the canonical one:
once consumers move to the canonical name, nothing reads the deprecated one and a fork's override
of it silently stops applying.

Current aliases:

| Deprecated | Canonical | Shipped through |
|---|---|---|
| `--vc-table-selected-bg` | `--vc-table-selected-bg-color` | 2.56.0 |

## Renaming a BEM Class

A block, element or modifier class is public API too, and so is a `--props-*` variable a component sets for its
styles: designs, forks and Site Builder's CSS select them. `ui-kit/public-classes.txt` lists them, and
`scripts/ui-kit-classes.test.ts` fails when the kit and the list differ. A modifier value built from a prop that the
component's `vc-<name>.scss` does not style is listed only as `*` (`vc-rating--mode--*`), so the test does not notice
when it is renamed.

To rename a class, render the old one next to the new one for a deprecation cycle and style the new one only:

```vue
<!-- vc-button__slot: deprecated, use vc-button__label -->
<span class="vc-button__label vc-button__slot">
```

For a modifier built from a prop (`vc-checkbox--size--${size}`), keep both selectors in the styles as well: the list
takes the values from there.

```scss
&--dim,
&--size { // deprecated, use --dim
  &--sm { … }
}
```

For a `--props-*` variable, set both names. Then run `yarn generate:ui-kit-classes`: the list gains the new name and
keeps the old one. When the old name goes, the test fails: run the command again and list the name under Breaking
changes in the PR.

### Blocks

The list takes a component's block from its file name. After the component's file is renamed to the new block, the old
root class, its `--props-*` variables and the values behind a `*` (`vc-chip--size--sm`) leave the list, even while the
component still renders them. The old elements and other modifiers stay while they are rendered. Run
`yarn generate:ui-kit-classes` in the same change.

Forks target a block in `_custom.scss`, and nothing warns when it stops
matching. Our own styles name blocks outside the component as well: a design's
`designs/<name>/blocks/<block>.scss` and
`dark/<block>.scss` next to it (the file name is the block, loaded by
the design's `index.scss`) and the preset stylesheets `ui-kit/presets/<name>.scss` and `assets/presets/<name>.scss`. Rename them in the
same change and list the rename under Breaking changes in the PR. `yarn check:designs` fails on a block
file named after no block, and on a selector whose last compound has no class of a block (in a design, of
the file's own block); the old name next to or above such a class passes, so search for it.

## Deprecating a Prop Value

When deprecating a specific *value* of a prop (e.g. renaming a `variant` option `solid-light` → `soft`, or a `color`/`size` value) while keeping the prop itself, the old value must keep working during the deprecation period.

### 1. Type declarations (`*.types.d.ts`)

Add the new value to the union and keep the old one with a JSDoc `@deprecated` tag (canonical values first, deprecated aliases last):

```ts
type VcButtonVariantType =
  | "solid"
  | "soft"
  /** @deprecated Use "soft" instead. */
  | "solid-light";
```

### 2. Runtime normalization (`*.vue`)

Map the deprecated value to its canonical replacement before using it in the template, and emit a one-time dev warning. Use the shared `resolveVariant` helper (`ui-kit/utilities/variant-compat.ts`), which dedupes warnings per `(component, value)` pair behind `import.meta.env.DEV`:

```ts
const canonicalVariant = computed(() => resolveVariant("VcButton", props.variant));
```

Render using the canonical value (e.g. in the `:class` binding) so styles only need to target canonical names. The old value's class (`vc-button--solid-light--*`) is no longer rendered: run `yarn generate:ui-kit-classes` and list it under Breaking changes in the PR. Add new deprecated→canonical pairs to `LEGACY_VARIANT_MAP` in `variant-compat.ts`.

### 3. Documentation

- Add the deprecated aliases to the relevant `argType` `description` in the story file (keep the control `options` listing only canonical values — do not offer deprecated values in the control).
- Add the pairs to the component's `Deprecations` story (see below).

## The `Deprecations` Story

Every component that has *any* deprecated API surface — deprecated prop values, renamed props, renamed slots or events — gets a single story exported as `Deprecations`. It renders each deprecated item next to its canonical replacement so reviewers can confirm they behave identically, and it triggers the dev console warnings live.

Tag the story with `tags: ["deprecated"]` so `storybook-addon-tag-badges` shows the **Deprecated** badge on the `Deprecations` node in the sidebar. This is how a *partial* deprecation surfaces in the sidebar: the badge sits on the story, not the component.

> **Component vs. partial deprecation.** A fully deprecated component carries `tags: ["deprecated"]` on its **meta** (badge on the component node — see "Deprecating a Component"). A component that is still current but has deprecated props/values carries the tag on the **`Deprecations` story** instead. The sidebar has no per-prop node, so a single prop cannot be badged directly — the badged `Deprecations` story is the closest equivalent. For a fully deprecated *prop* you may additionally group it under a `table: { category: "Deprecated" }` in `argTypes`, which labels it in the Docs args table.

```ts
export const Deprecations: StoryType = {
  tags: ["deprecated"],
  parameters: {
    docs: {
      description: {
        story:
          "Deprecated API kept for backward compatibility. Each row shows the deprecated form next to its canonical replacement — they behave identically and emit a one-time dev console warning. Prefer the canonical form in new code.",
      },
    },
  },
  render: (args) => ({
    components: { VcButton },
    setup: () => ({ pairs: DEPRECATED_VARIANTS, args }),
    template: `<div class="space-y-6">
      <div class="grid grid-cols-[1fr_auto_1fr] gap-4 items-center" v-for="pair in pairs" :key="pair.legacy">
        <VcButton v-bind="args" :variant="pair.legacy">{{ pair.legacy }}</VcButton>
        <div class="text-neutral-400">→</div>
        <VcButton v-bind="args" :variant="pair.canonical">{{ pair.canonical }}</VcButton>
      </div>
    </div>`,
  }),
};
```

## Checklist

```
Component deprecation:
- [ ] *.stories.ts — tags: ["deprecated"] + parameters.deprecated with message
- [ ] index.ts — /** @deprecated */ JSDoc on export
- [ ] types.d.ts — /** @deprecated */ JSDoc on GlobalComponents entry
- [ ] *.vue — console.warn behind import.meta.env.DEV (after defineProps)
- [ ] eslint.config.js — vue/no-restricted-html-elements rule
- [ ] Migration guide provided

Prop deprecation:
- [ ] *.vue — console.warn behind import.meta.env.DEV with prop check
- [ ] Backward compatibility maintained

CSS variable deprecation:
- [ ] vc-<name>.scss — old name chained into the new name's fallback, assigned to the private var
- [ ] ui-kit/styles/dark/** — overrides an input to the chain, not the aliased property itself
- [ ] ui-kit/styles/_ui-kit-tokens.scss / assets/styles/_colors.scss / assets/styles/main.scss — if the token is declared
      there instead, the canonical name reads the deprecated one ahead of its existing fallback
- [ ] designs/*/ (_tokens.scss, blocks/, dark/) — our designs set the new name
- [ ] ui-kit/presets/*.scss, assets/presets/*.scss — our preset stylesheets set the new name
- [ ] assets/styles/README.md token table — a shape or type token keeps a row for each name the
      code reads (scripts/design-token-table.test.ts fails otherwise)
- [ ] *.stories.ts — any demo of the old name switched to the new one
- [ ] DEPRECATION.md — row added to the alias table
- [ ] Backward compatibility maintained

CSS class or `--props-*` rename:
- [ ] *.vue — the old name rendered (or set) next to the new one
- [ ] ui-kit/public-classes.txt — regenerated with `yarn generate:ui-kit-classes`
- [ ] Backward compatibility maintained

Prop value deprecation:
- [ ] *.types.d.ts — new value added, old value /** @deprecated */ in the union
- [ ] *.vue — value normalized via resolveVariant (or equivalent), renders canonical
- [ ] variant-compat.ts — deprecated→canonical pair added to LEGACY_VARIANT_MAP
- [ ] *.stories.ts — argType description lists aliases; Deprecations story (tags: ["deprecated"]) shows old→new pairs
- [ ] Backward compatibility maintained
```
