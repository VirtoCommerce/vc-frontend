# Styles: cascade layers and designs

This folder holds the storefront's global stylesheets and the **cascade-layer order** every
stylesheet in the app is sorted into. Layers decide who wins *before* specificity does: our
component styles sit in low layers, design and print rules in higher ones, and anything a fork
writes outside a layer beats all of them.

The storefront ships two designs from one markup: `classic` (default) and `soft`. The `design`
setting in `client-app/config/settings_data.json` picks one, unless a published
[Site Builder theme](#site-builder-themes) brings its own; `app-runner.ts` writes it to
`<html data-design="…">` before the app mounts, and `addPresetToThemeContext`
(`core/composables/useThemeContext.ts`) writes the active colour preset's file name to
`<html data-preset="…">`. The design switches styles only: markup and `Vc*` props never change,
and the design never changes the preset.

## Where does my change go?

Find your change, then read its section below. Paths are under `client-app/`. The Tailwind scales are in the ui-kit
preset, `ui-kit/tailwind-preset.ts`; the root `tailwind.config.ts` only extends it.

| Change | For | File | Layer | Token / selector | Check |
| --- | --- | --- | --- | --- | --- |
| Shape, spacing, type | one design | the design's `_tokens.scss` in `designs/<design>/` | `theme` | an existing `--vc-*` token on `html[data-design="<design>"]`; dark: `html.dark[data-design="<design>"]` | `check:designs`; Storybook Design |
| Page frame: canvas, side space, column, the space around header, page and footer | one design | the design's `_tokens.scss` in `designs/<design>/` | `theme` | the `--vc-frame-*` tokens ([Page frame](#page-frame)) on `html[data-design="<design>"]` | `check:designs`; Storybook VcFrame (side space, column, gaps); the canvas: the app |
| The same, no token yet | every design | the component; a scale: `ui-kit/tailwind-preset.ts` | `vc.kit` / `vc.app`; a scale: unlayered (utilities) | a new token, today's value as its fallback, its name agreed first | token-table test (shape, type); `build:core-types` after the preset |
| One part, no token | one design | `designs/<design>/blocks/<block>.scss`; dark: `dark/<block>.scss` next to it | `vc.design.app`, a kit block's `vc.design.kit` | the block's own BEM classes, every state | `check:designs` |
| Colour, whole palette | one preset, light and dark | a stock preset: `ui-kit/presets/<preset>.json`, `<preset>.dark.json`; the theme's own: the same in `assets/presets/`, listed in its `index.ts` | unlayered | palette (`color_primary_500`), app (`color_link`) and kit (`color_vc_*`) keys | Storybook Theme preset + dark |
| Colour, one block | one preset | a kit block in a stock preset: `ui-kit/presets/<preset>.scss`; an app block, or the theme's own preset: `assets/presets/<preset>.scss` | `vc.preset` | the public colour token on `html[data-preset="<preset>"]`, dark: `html.dark[data-preset="<preset>"]`, same file; a block or BEM part below it only for a part with no token | `check:designs` |
| Colour, one block | one design | the design's `_tokens.scss` or `blocks/` | `theme` / `vc.design.*` | the public colour token first; preset variables only | `check:designs` |
| Colour, one kit block with a `--vc-<component>-*` colour token | every preset and design | `ui-kit/styles/_ui-kit-tokens.scss`: the token's default on `:root`, its dark default on `html.dark` | `theme` | the token, preset key first: `var(--color-vc-<key>, var(--color-<colour>-<step>))`; never the variable it feeds, set on the block in `ui-kit/styles/dark/**` | two presets, light and dark |
| Colour, one block | every preset and design | the component; dark: `ui-kit/styles/dark/**` (kit, a part with no token), `assets/styles/dark/{shared,pages,modules}/**` (app, the component's own path) | `vc.kit` / `vc.app` | palette or semantic tokens, never a literal | two presets, light and dark |
| An in-tree module or app block | one design / one preset | `blocks/` / `assets/presets/<preset>.scss` | `vc.design.app` / `vc.preset` | as above; the file leaves with the module | `check:designs` |
| A Module Federation remote | anything | the remote's own repository (the pilot, sales-rep: `VirtoCommerce/vc-module-sales-rep`) | — | host kit components, `--vc-*` tokens and preset variables (`--color-*`) only | the remote's docs |
| Anything | a fork | `assets/styles/_custom.scss` | unlayered | `:root`, `html[data-design]`, `html[data-preset]`, `html.dark` | — |

A colour that belongs to one preset goes in that preset, not in a design: `vc.preset` beats `vc.design`.
A preset sets a component's colour token on its `html`, where it is inherited, so a block that sets the same token on
its own element keeps its choice.
A kit block's dark colour default goes on its token, never on the block: a `ui-kit/styles/dark/` rule that sets the
variable the token feeds (`--bg-color`, `--vc-icon-color`) hides the token in dark, so a preset stylesheet's, a design's
or a fork's token never reaches the block. The `html.dark` block stays in `theme`, where a design's
`html.dark[data-design]` token beats it; from `_dark-kit.scss` (`vc.kit`) it would beat the design's.
Sections: [Designs](#designs), [Recolour with a preset stylesheet](#recolour-with-a-preset-stylesheet),
[Modules and remote plugins](#modules-and-remote-plugins), [Shape and typography tokens](#shape-and-typography-tokens),
[Page frame](#page-frame).
A fork never edits our components or our designs' folders: [Customise a design](#customise-a-design),
[Make your own design](#make-your-own-design).

How to verify:

- Storybook (`yarn storybook:dev`): the Design, Theme preset and dark (sun/moon) toolbar switches, or
  `&globals=design:<design>;themePreset:<preset>;darkMode:dark` appended to a story or Docs URL.
- `yarn check:designs`: every design folder and preset stylesheet ([Checks](#checks)).
- `yarn test:unit run scripts/design-token-table.test.ts`: the [token table](#token-table) lists every shape and type
  token the styles read.
- A change for one design or one preset leaves classic computing exactly as before: compare computed styles
  (`getComputedStyle`), not screenshots.
- One story set per component: the toolbars show it in every design and preset; no per-design story, none pins a design.
- `yarn build && yarn check:css-layers` after a change to the layer order or an entry stylesheet.

---

## The order

`_layers.scss` is the single source of the order:

```css
@layer theme, base, plugins-vendor, vc, components, plugins, utilities, custom-sections;
@layer base.tw, components.tw;
@layer vc.vendor, vc.kit, vc.app, vc.design, vc.preset, vc.print;
@layer vc.design.kit, vc.design.app;
```

- The first declaration a page sees fixes the order; an identical re-declaration is a no-op. So
  **every entry stylesheet starts with `@use "layers"`** (by relative path where `@/` does not
  resolve, as in `storybook-styles/`), and the entries can never disagree.
- Every layer name used anywhere is in this statement. `yarn check:css-layers` fails otherwise
  (it reads the app build; Storybook is not checked).
- Top-level names other than `vc`, `plugins-vendor`, `plugins` and `custom-sections` are Tailwind v4's own, in its
  own relative order, so moving to v4 does not move our layers. `plugins` is reserved for Module
  Federation plugin CSS: above every host component layer, below the host utilities.
  `plugins-vendor` is reserved for third-party CSS a plugin bundles: above host preflight, below
  every host component layer and below the plugin's own `plugins` rules.
- **The order is public API for forks: a layer is never reordered or renamed**, and a new one keeps the
  order of every existing pair (`vc.preset` went in between `vc.design` and `vc.print`).

> **Tailwind 3 trap.** A block named exactly `@layer base`, `components` or `utilities` is a
> Tailwind 3 directive, not a native layer: Tailwind moves its contents to the matching
> `@tailwind` rule. Never write one expecting a native layer; use the dotted names above.

## What goes where

| Layer | Contents |
| --- | --- |
| `theme` | `ui-kit/styles/_fallback-palette.scss` (the default preset's palette, so the kit has colours without the theme; the active preset, set unlayered, always wins), `ui-kit/styles/_ui-kit-tokens.scss` with classic's `--vc-radius` (both from the kit's entry, `ui-kit/styles/index.scss`), `_colors.scss`; each design's `_tokens.scss` (`client-app/designs/<name>/`). A design's colour tokens take colour only from preset variables |
| `base.tw` | all of `preflight.scss`: `@tailwind base`, its `@layer base {}` rules (incl. the typography roles and the focus ring), the number-input and `::-ms-reveal` rules |
| `plugins-vendor` | reserved, empty: third-party CSS bundled by a plugin |
| `vc.vendor` | swiper (`ui-kit/styles/_swiper.scss`, from `ui-kit/styles/index.scss`), nouislider (`ui-kit/.../slider/nouislider.layer.css`) |
| `vc.kit` | ui-kit SFC styles (automatic, see below), `ui-kit/styles/_popover-host.scss` (`#popover-host`, which the `uiKit` plugin adds to `body`), `ui-kit/styles/_focus-zone.scss` (`[data-vc-focus-zone]`, which `showFocusZone()` sets on its target), `ui-kit/styles/_dark-kit.scss`, all from `ui-kit/styles/index.scss` |
| `vc.app` | app SFC styles (automatic), `_helpers.scss`, `_deprecated.scss`, `vendors/_builder-io.scss`, `html { scroll-padding-top }`, `_dark-app.scss` |
| `vc.design.kit` | a design's kit block files: `client-app/designs/<name>/blocks/vc-*.scss` and `dark/`, wired by the design's `index.scss` |
| `vc.design.app` | a design's app block files: `client-app/designs/<name>/blocks/` and `dark/`, wired by the design's `index.scss`; beats `vc.design.kit`, so an app block on a kit component's root beats that component's block in any load order |
| `vc.preset` | a preset's stylesheet, `client-app/ui-kit/presets/<name>.scss`, then the theme's `client-app/assets/presets/<name>.scss` ([Recolour with a preset stylesheet](#recolour-with-a-preset-stylesheet)) |
| `vc.print` | `ui-kit/styles/_print-kit.scss` (`ui-kit/styles/print/**`, from `ui-kit/styles/index.scss`), then `_print.scss` (`html`, `body`, `#app`); every component's top-level print-only `@media`, moved there automatically |
| `components.tw` | `@tailwind components` |
| `plugins` | reserved, empty |
| `utilities` | declared, empty on Tailwind 3 |
| `custom-sections` | the CSS of a Site Builder custom section, added at runtime per type and scoped to its sections (`shared/static-content/custom-sections`): above every other layer, so it wins inside its own section over every layered rule; unlayered CSS (`_custom.scss`, a plugin's own stylesheet) still wins, except over a section's `!important`. It needs `@scope` (Chrome 118, Safari 17.4, Firefox 128): an older browser renders custom sections unstyled |

Element-level dark token remaps stay with their dark files (`vc.kit` / `vc.app`), never in `theme`.

### Unlayered, on purpose

- `_custom.scss`, loaded just before `@tailwind utilities` at the end of `main.scss`;
- the Tailwind utilities;
- the runtime preset `<style id="vc-theme-variables">` from `core/plugins/config.plugin.ts`: its
  `--color-*` names overlap with none of our declarations;
- third-party runtime CSS (Builder SDK, Google Maps, tw-elements);
- plugin stylesheets, until they move into `plugins`.

Unlayered CSS beats every layer, whatever its specificity. So one class in `_custom.scss` overrides
any component, design, dark or print rule; a Tailwind utility in a template always wins over BEM, and
fork CSS keeps working against utilities as before; plugin stylesheets beat our layered components.

`!important` inverts across layers: a layered `!important` beats an unlayered one, so a fork's
unlayered `!important` (`_custom.scss`) cannot override one inside a layer (swiper's and
nouislider's in `vc.vendor`). Never add `!important` to our styles; `yarn check:css-important`
fails on one ([Checks](#checks)).

### Component styles are layered for you

`postcss.sfc-layers.cjs` (registered in `postcss.config.cjs`, after `tailwindcss`) wraps every
Vue SFC `<style>` module, a kit component's `vc-<name>.scss` loaded by `<style src>` included:
`client-app/ui-kit/**` → `vc.kit`, every other component → `vc.app`.
A top-level `@media` whose every comma-separated query starts with `print` or `only print` goes to
`vc.print` instead, so it beats every design rule in print; `@media screen, print` stays put. The
plugin hoists `@charset`/`@import`, restates the `_layers.scss` order in front of each module (a
component chunk can load before the entry CSS, as in the federation build), and skips `App.vue` and
every `.scss`/`.css` entry. **Never hand-wrap an SFC style in `@layer`.** Each SFC module carries one
copy of the order statements; an identical re-declaration changes nothing.

Inside `vc.kit`, load order differs between the storefront and Storybook, so VcButton's base rules sit
in `:where()` (zero specificity), and `vc-button.test.ts` pins which rules. A kit parent lays it out
with its plain BEM class in any load order, never `&__x.vc-button`. Other kit roots get no blanket
`:where()`: a parent's single class on them still depends on load order, so a root moves to `:where()`
only when that changes nothing on screen.

**For forks:** a fork rule inside `@layer vc.kit` that sets a layout property on a VcButton root with
a single class now wins in any load order, where it used to win or lose by file order; check that
such a rule still gives the look you want. Fork CSS in `_custom.scss`, app SFCs and designs is
unaffected: unlayered CSS, `vc.app` and `vc.design` already beat `vc.kit`.

### Entry stylesheets

Each is layered by hand and starts with `@use "layers"`: `preflight.scss`, `vendors.scss`,
`main.scss` (loaded by `App.vue`), and in Storybook
`storybook-styles/preflight.scss` and `main.scss` (`utilities.scss` stays unlayered). A new entry
follows the same pattern: `@use "layers"` first, then each part with `@include meta.load-css(…)`
inside its `@layer` block. A vendor's CSS is loaded with a plain `@import … layer(vc.vendor)`
(`ui-kit/styles/_swiper.scss`).

ui-kit's global styles have one entry of their own, `ui-kit/styles/index.scss`: it puts each of its
files in its layer (`theme`, `vc.vendor` for swiper, `vc.kit`, `vc.print`), so `main.scss` and Storybook's `main.scss` load it
whole, after `@use "layers"`, with `@include meta.load-css("@/ui-kit/styles")` outside any `@layer`
block. Sass moves swiper's plain `@import … layer(vc.vendor)` above the order statement of `_layers.scss`, so
the order holds only because the page links preflight, which starts with `@use "layers"`, ahead of this entry:
`index.html` in the app, `preview-head.html` in Storybook. A file the kit adds goes in that entry, never in an app's entry stylesheet.

A design's `index.scss` (`client-app/designs/<name>/`) does not restate the order: the preflight
`<link>` in `index.html` (`.storybook/preview-head.html` in Storybook) declares it before any design
CSS runs, so `index.scss` only puts its files in their layers: `@layer theme`, `@layer vc.design.kit` and
`@layer vc.design.app`.

---

## Designs

A design is a folder in `client-app/designs/`:

```text
client-app/designs/
  <name>/             # one folder per design; ours is soft
    design.ts         # export const design = { fonts: ["https://…"] }: its font stylesheet URLs
    _tokens.scss      # html[data-design="<name>"] { token values }
    index.scss        # the wiring, the same in every design (below)
    blocks/           # one file per BEM block, ui-kit's and the app's, named after it
      footer-links.scss
      vc-widget.scss
    dark/             # the same blocks' dark values, same file names
      footer-links.scss
      vc-tab-switch-group.scss
```

ui-kit holds only the base look, never a design: a design is one of the app's looks, and an app may have many.

- The folder name is the design name: the value of `design` in `client-app/config/settings_data.json`,
  read at build time. The design of a published [Site Builder theme](#site-builder-themes) outranks it.
- Classic has no folder: it is the components' own styles and the token defaults. A design sets only
  what differs from classic.
- The app finds designs by folder (`client-app/core/utilities/design/index.ts`); nothing lists their
  names. An unknown `design` logs a warning in development and falls back to classic. The storefront
  downloads only the active design's styles; classic downloads none.
- `blocks/` and `dark/` hold files directly; the file name is the block's class (`vc-widget.scss` for
  `.vc-widget`).

### Wiring

The design's `index.scss` in `client-app/designs/<name>/` loads its files, each in its layer:

```scss
@use "sass:meta";

@layer theme {
  @include meta.load-css("tokens");
}

@layer vc.design.kit {
  html[data-design="soft"] {
    @include meta.load-css("blocks/vc-widget");
  }

  html.dark[data-design="soft"] {
    @include meta.load-css("dark/vc-tab-switch-group");
  }
}

@layer vc.design.app {
  html[data-design="soft"] {
    @include meta.load-css("blocks/footer-links");
  }

  html.dark[data-design="soft"] {
    @include meta.load-css("dark/footer-links");
  }
}
```

It has one line per file of its folder; a `@layer` or `html` block with no line is left out.

Kit blocks (components in `client-app/ui-kit/`) go in `vc.design.kit`, app blocks in `vc.design.app`, the same order as `vc.kit`
before `vc.app`: an app block on a kit component's root beats that
component's block, whichever file loads first.

The design name appears in `_tokens.scss` and the two `index.scss` only. A design that loads no file
yet keeps one comment line in `index.scss` instead.

### Two ways a design changes the look

1. **Tokens** (`_tokens.scss`): the custom properties the components read, such as `--vc-radius` and
   `--vc-button-radius`. First choice: if the component already reads a token for the value, set the
   token.
2. **Block files** (`blocks/`, `dark/`): when no token covers it, the design restyles the block's BEM
   elements and modifiers directly.

A token an element sets on itself (`--vc-button-radius` on `.vc-input` and `.vc-date-range-input`) is
overridden on that element's block, not on `html`: in the design's `blocks/<block>.scss`
(`vc-input.scss`, `vc-date-range-input.scss`), or on that block in `_custom.scss`. Tooltips and
dropdown menus set `--vc-popover-radius` on their popover the same way; set `--vc-tooltip-radius`
and `--vc-dropdown-menu-radius` instead, on `html` as usual. `VcActionMenu` passes its radius to its
popover as a prop, so it does not follow `--vc-popover-radius` either: set `--vc-action-menu-radius`.
Soft's organization switcher and preferences menu set `--vc-popover-padding` and
`--vc-popover-border-width` on `.organization-switcher` and `.preferences-menu` the same way (the preferences
menu's padding in both designs), and their panels subtract both from the card's size (20rem × 50vh; 38.75rem,
or 23.25rem with one column).
The account menu does the same on `.account-menu` (34.5rem; with one column the panel is half the two-column panel;
its padding in both designs).
Override them on `html[data-design="soft"] .organization-switcher`, `html[data-design="soft"] .preferences-menu` or
`html[data-design="soft"] .account-menu` in `_custom.scss`, as lengths (`0px`, not `0`). The preferences menu also sets the `--vc-menu-item-*` row
tokens and `--vc-focus-ring-color` (`--color-vc-focus-ring` still wins) on `.preferences-menu__list` and
`--vc-icon-color` on `.preferences-menu__trigger`, and its appearance switch sets `--vc-icon-color` and
`--vc-tab-switch-color` on `.color-mode-switch` (`html.dark[data-design="soft"]` for dark): override them on
those blocks, not on `html`. The account menu's panel sets the ring token on `.account-menu-panel`,
`--vc-icon-color` on `.account-menu-panel__avatar` and the `--vc-menu-item-*` fills on `.account-menu-panel__sections`
(and the selected fill); its footer sets the fills and the inline padding on `.account-menu-footer`, and
`--vc-icon-color` on `.account-menu-footer__icon` (and its `--danger` modifier). The avatar's icon colour and
`--vc-menu-item-radius` (on `.account-menu-panel__sections` and `.account-menu-footer`) are set in both designs, the
rest in soft: override them on those blocks and elements (under `html[data-design="soft"]` for soft's values,
`html.dark[data-design="soft"]` for dark).
Soft's tab switch group block sets the `--vc-tab-switch-*` tokens of its switches, all but
`--vc-tab-switch-checked-text-color`, on `.vc-tab-switch-group`, and on a vertical group
(`.vc-tab-switch-group--direction--vertical`) it also sets `--vc-tab-switch-group-radius`, to the theme radius
instead of the pill one, and derives the rows' `--vc-tab-switch-radius` from it. So a value on `html`, or on the
group from a component's own class, doesn't reach them. Override the switch tokens on
`html[data-design="soft"] .vc-tab-switch-group` in `_custom.scss`; that rule reaches vertical groups too. For a
vertical group's own radii, set both `--vc-tab-switch-group-radius` and `--vc-tab-switch-radius` on
`html[data-design="soft"] .vc-tab-switch-group--direction--vertical`, after that rule.

The mobile menu's rows set `--vc-icon-size` on `.mobile-menu-link__icon` (`2rem`; soft `1.375rem`), and soft sets the
count badge's `--vc-badge-soft-neutral-bg`, `--vc-badge-soft-neutral-border` and `--vc-badge-soft-neutral-text` on
`.mobile-menu-link` (the border transparent, so the background shows under it): override them on those blocks. In
dark the kit takes the badge's background and text from the preset, not from these tokens. A row reads its block padding from `--mobile-menu-link-padding-block` (`0.25rem` when unset); the main
menu's guest rows set it on `.main-menu__link--guest` (`0.375rem`; soft `0.25rem`).

Soft's mobile menu panel (`designs/soft/blocks/mobile-menu.scss`) paints its glass on `.mobile-menu::before` and the
page's scrim on `.mobile-menu::after`. The panel sets the default shadow step (`--vc-shadow-default-1`, `-2`) on its
`::before` from the header's `--app-header-plate-lift`, which dark sets on `.app-header` in `dark/app-header.scss`.

Soft's typography block sets every `--vc-typography-*` size, weight, case, line height and letter
spacing token on the `h1`–`h6` variant modifiers, so a value on `html` doesn't reach them. Override
them on `html[data-design="soft"] .vc-typography--variant--h1` (and so on) in `_custom.scss`: your value
then applies at every width, soft's `lg` step for `h1`–`h3` included.

Soft's catalog card (`designs/soft/blocks/product-card.scss`) sets, in the grid, `--vc-product-title-link-color` and
`--vc-product-title-link-hover-color` on `.product-card__title`, and in the list `--vc-product-price-font-size` on
`.product-card__price`. Its stock chip (`designs/soft/blocks/in-stock.scss`) sets `--vc-chip-tonal-success-text`,
`-warning-text` and `-danger-text` on `.in-stock`. Soft's kit blocks set `--vc-property-font-size`,
`--vc-property-label-color` and `--vc-property-value-color` on `.vc-product-properties`, `--vc-icon-size` on
`.vc-product-actions--direction--horizontal` and `.vc-product-actions--direction--vertical`,
`--vc-button-icon-size` on `.vc-quantity-stepper`, and `--vc-icon-stroke` on `.vc-quantity-stepper__decrement` and
`.vc-quantity-stepper__increment`. Soft's `blocks/vc-product-card.scss` sets `--vc-product-properties-display` to
`none` on `.vc-product-card__content` in a list row without a status cell, under `containers.4xl`; soft's
`.vc-product-properties` reads it as its `display`, `flex` when unset. In dark, its `dark/vc-product-card.scss` also sets
`--vc-product-title-link-color` and `--vc-product-title-link-hover-color` on `.vc-product-card`, and the catalog card
(`designs/soft/dark/product-card.scss`) sets the grid title's `--vc-product-title-link-hover-color` on
`.product-card__title`. A value on `html` doesn't reach them: override them on those blocks and elements under
`html[data-design="soft"]` in `_custom.scss`, the dark ones under `html.dark[data-design="soft"]`. The card's shadows
are the theme's steps, which soft reshapes on the card: `--vc-shadow-lg-<n>` on a grid card's hover
(`.vc-product-card--border.vc-product-card--view-mode--grid:hover`), `--vc-shadow-md-<n>` and, on hover,
`--vc-shadow-lg-<n>` on a list row (`.vc-product-card--border.vc-product-card--view-mode--list`), and in dark also
`--vc-shadow-inner-1` on a grid card. The frosted actions pill draws its rim from `--vc-shadow-default-<n>` on
`.vc-product-actions--background`. Set them on the same selectors, restating dark. In light, the two parts of the grid
card's hover shadow are `--vc-card-hover-shadow-1` and `--vc-card-hover-shadow-2`, set on `html[data-design="soft"]`; a
linked VcItemCard's `--vc-item-card-hover-shadow` reads the same two, so set them there to change both cards. Dark reads
neither.

VcVariantPicker with `type="card"` reads `--vc-variant-picker-card-padding`, the space between the
card's edge and its content (classic: `0.375rem` top and bottom, a side padding that grows with the
picker size: `0.625rem` at `xxs`, then `0.75rem`, `0.875rem`, `1rem`, `1.125rem` at `lg`). Set it on
the picker, on its VcVariantPickerGroup or on `html`; `0` lets content such as an image run to the
card's edge.

A block file is written exactly like the component's own `vc-<name>.scss`: the same BEM nesting and `$x: &`
captures (rule 13 of `.claude/rules/styles.md`), `@apply` allowed, no prefix. One difference: it loads
nothing outside its own design folder (a component may `@use "@/ui-kit/styles/focus-ring"`, a design
file may not). `index.scss` puts `html[data-design="…"]` (`html.dark[data-design="…"]` for `dark/`) in
front of every selector.

The rules for block files:

- A block file may restyle any component, not only its own block: `blocks/product-card.scss` may reach the kit's
  `.vc-input__input` inside the card. Each selector still ends on a class of a component's block.
- Its rules win over the component in every state, so write each state that should look different
  too (hover, disabled, active, modifiers).
- Dark values go in `dark/<block>.scss`; they win over the component's dark styles.
- An element a design restyles must be styled with BEM in the template, not utilities: a utility in
  the template always wins.
- Colour only from preset variables (the [value rule](#recolour-with-a-preset-stylesheet)); a
  recolour that belongs to one preset goes in that preset's stylesheet.
- Don't set `opacity`, `transform` or `transition` where a Vue `<Transition>` utility class in the template sets it: the
  utility wins. A transition class that is a BEM modifier (`bottom-header__dropdown--closed`) is restyled like any modifier.

Print rules sit in `vc.print` and win in print, so a block file needs no screen-only `@media` and
never restates print. Token values apply in print too, except the frame's side space, column, gap and header and footer
offsets and its canvas, which VcFrame resets (`--vc-frame-main-min-height` still applies)
([Page frame](#page-frame)).

### Make your own design

1. Pick a name, e.g. `mybrand`, copy `client-app/designs/soft/` to `client-app/designs/mybrand/` and replace
   `soft` with your name in the copy's `_tokens.scss` and `index.scss`. In the copy, delete the `blocks/` and
   `dark/` files and the lines that load them, except `blocks/vc-widget.scss` for soft's lg widget titles
   (`fontSize.base`).
2. In `design.ts`, replace soft's font URL with your font stylesheet URLs (or leave the list empty).
3. Edit `_tokens.scss` (already loaded in `index.scss`, see [Wiring](#wiring)): replace soft's
   values with yours and set only the tokens that differ from classic: those from the
   [token table](#token-table) or, like soft's `--vc-widget-padding-x`, another `--vc-*` property a
   component reads in its `vc-<name>.scss`. Point the font-family tokens at your fonts, or delete both to
   keep classic's Lato:
   ```scss
   html[data-design="mybrand"] {
     --vc-radius: 0px;
     --vc-button-radius: 2rem;
     --vc-base-font-family: "Brand Sans", sans-serif;
   }
   ```
4. When no token covers what you need, add `blocks/<block>.scss` and write the block's styles as in
   the component, loading nothing outside the design's folders; dark values go in `dark/<block>.scss`.
   Every block's files go in `designs/mybrand/`, never in ui-kit's folder, which the ui-kit package ships;
   the design's `index.scss` loads a ui-kit block's in `@layer vc.design.kit` and an app block's in
   `@layer vc.design.app` ([Wiring](#wiring)).
5. Turn it on: `"design": "mybrand"` in `client-app/config/settings_data.json`.
6. Check: `yarn check:designs`, then pick it in Storybook's Design toolbar (`yarn storybook:dev`); any story or Docs page opens in a design when you append `&globals=design:<name>` to its URL, for example `?path=/docs/components-organisms-vcwidget--docs&globals=design:soft`.
   A component has one story set: the Design toolbar or the URL global shows it in any design, so no
   story is written per design and none pins a design.

### Customise a design

1. Find the token for what you want to change in the [token table](#token-table). Not there? Look
   for a `--vc-*` custom property the component reads in its `vc-<name>.scss`, such as
   `var(--vc-button-icon-size, …)` in `vc-button.scss`.
2. Set it in `client-app/assets/styles/_custom.scss`:
   - every design: `:root { --vc-button-radius: 4px; }`
   - one design: `html[data-design="soft"] { --vc-button-radius: 4px; }`
   - one design in dark: `html.dark[data-design="soft"] { … }`

   A [Site Builder theme](#site-builder-themes) may put another design on, and `html[data-design="soft"]` then stops
   matching. What must hold in every design goes on `:root`, or on the block itself (`.app-footer { … }`) for a token
   the theme's styles may set too.
3. No token for it? Write the rule in `_custom.scss` under the design:
   `html[data-design="soft"] .account-navigation-item__title { text-transform: uppercase; }`.
   It wins over the component in every state, so add each state you need.
4. Other fonts for a design: set them in `client-app/designs/custom-fonts.ts`.
5. Never edit our components or the folders of our designs: your change would conflict with every
   update.

Soft's desktop header plate (`designs/soft/blocks/app-header.scss`, dark in `designs/soft/dark/app-header.scss`)
paints its glass on `.app-header__sticky::before`, and the open catalog its own on `.bottom-header__dropdown`. The
plate sets the default shadow step on itself (`--vc-shadow-default-1` the line under it, `-2` its shadow), and so does
the mobile plate on `.mobile-header__bottom` (`designs/soft/blocks/mobile-header.scss`). The glass's recipe
(`--app-header-plate-*`) is set on `.app-header`: the mobile plate reads it too, the mobile menu panel its lift.
Soft's mobile strip (`.mobile-header__top`, the addresses) is transparent like the desktop's and sits above the plate,
in the header's top margin, out of the box that pins: it scrolls away and the plate pins flush. The margin and the
strip's height both read `$strip-height` in that file. Under an announcement, the header's first child, the strip
follows it in the flow, as on the desktop, and the margin goes. The announcement and the strip then pin with the plate,
and the pinned plate's glass reaches up behind the strip.
To restyle the glass, override those rules in `_custom.scss` on `html[data-design="soft"] …`. `_custom.scss` is unlayered and
beats soft's own variants, so restate each value you change where soft changes it: in dark
(`html.dark[data-design="soft"]`: on `.app-header` the fill, the sheen, the line, the ring, the lift and the pinned
middle stop `--app-header-plate-tint-middle-stuck`, which both pinned plates read; the shadow on
`.app-header__sticky` and `.mobile-header__bottom`), pinned (`.app-header__sticky--stuck` and
`.mobile-header--stuck .mobile-header__bottom`: the shadow) and in `@supports not (backdrop-filter: blur(1px))` (the
three stops, solid).
The glass is on `.app-header__sticky::before`: a backdrop-filter on the plate would make it the Backdrop Root, and the
fullscreen catalog inside it could blur nothing but the plate. While the catalog is open the plate has
`app-header__sticky--catalog-menu-visible` and hides its own glass: the catalog's dropdown paints it over the row and
on below as one surface, since two backdrop-filters would each blur only their own box and leave a seam.
The dropdown carries the row's height as `--bottom-header-height`, and `bottom-header__dropdown--leaving` while it
closes; soft sets the menu's `--catalog-menu-padding-top` (classic `0.75rem`) to `0`.

Below `sm` a footer link group (`footer-links`) splits its links into `--footer-links-list-columns` columns, 1 by
default; the footer sets 2 on an odd last group, which spans the phone row. Set it on `.footer-links` or on
`.app-footer__group` in `_custom.scss`.

Soft's footer plates (`designs/soft/blocks/app-footer.scss`, dark in `designs/soft/dark/app-footer.scss`) are
`.app-footer__top` and `.app-footer__bottom`. Their corners and side padding read the plate tokens `--vc-plate-radius`
and `--vc-plate-padding-x`, which soft sets in `designs/soft/_tokens.scss`; soft's widgets follow them.
Both draw the default shadow step (`--vc-shadow-default-1`, `-2`), which soft sets on the full
footer, `.app-footer` without `app-footer--compact`; in dark both fill with `--vc-plate-bg-color` (else `additional-50`)
at 72%, whatever the preset's footer colours. Set the shadow tokens on `html[data-design="soft"] .app-footer` in
`_custom.scss`, restating dark (`html.dark[data-design="soft"]`). The compact footer (secure layout) keeps its flat band
in every design.

In dark the desktop header plate and the footer plates draw one shadow, `--vc-plate-shadow` (a 1px ring, the drop and a
hairline rim), which soft sets on `html.dark[data-design="soft"]` in `designs/soft/_tokens.scss`. Both read it as the
default step's second part, `--vc-shadow-default-2`; the footer drops the first part. To retune both, set
`--vc-plate-shadow` on `html.dark[data-design="soft"]` in `_custom.scss`; the pinned header
(`.app-header__sticky--stuck`) keeps its own deeper shadow.

The store logo, `AppLogo` (`shared/layout/components/app-logo/`), picks its image by the colour painted under it: the
logo for dark backgrounds where that colour is dark (OKLab lightness below 0.6), the main logo elsewhere, in print and
in a browser without style queries. It reads the colour from `--app-logo-bg-color`, which each surface sets on the
element that paints behind the logo: `.bottom-header` and `.minimal-header` (`--header-bottom-bg-color`),
`.secure-header` (`additional-50`), `.app-footer__top` (`--footer-top-bg-color`) and `.mobile-menu`
(`--mobile-menu-bg-color`). A design that paints the bottom header or the footer top in another colour sets that
surface's own token in its block file, as soft does for its header glass and its dark footer plate: `--bottom-header-logo-bg-color` on `.bottom-header`, `--app-footer-logo-bg-color` on
`.app-footer__top`. The colour stated is the surface's opaque colour, even where it is painted see-through: the logo reads its lightness and ignores alpha, so `transparent` or a faint dark wash reads as dark. A preset, a Site Builder palette or a token that recolours a surface needs nothing: the logo follows the
colour. A fork that repaints a surface with a rule of its own states the new colour beside it in `_custom.scss`:
`.app-footer__top { background-color: …; --app-logo-bg-color: …; }`. To force one image on a surface, set
`--app-logo-bg-color: black` there (the logo for dark backgrounds) or `white` (the main logo). A store without its own
logo for dark backgrounds shows its main logo on every surface.

For the core team, customising our own design = editing its folder; prefer adding a token to the
component (in that component's task) over a block file when several designs will need the same knob.

### Site Builder themes

A theme published in Site Builder may bring a design, which outranks the `design` setting. The theme snapshot names it
in `design`:

- An own design is kept in Site Builder instead of the repository, under a name that starts with `sb-`, which
  `yarn check:designs` refuses for a bundled design's folder. The snapshot gives its CSS as a path of Site
  Builder's endpoint on the storefront's own origin (`/api/site-builder/theme/css/…`). It comes with its own fonts and
  palette, in place of the bundled design and its preset; a white labeling preset still wins.
- A bundled design is `{ "name": "<bundled design>", "fonts": [] }`, with no `css` or `cssUrl`. The storefront loads
  that design's styles and fonts and keeps the active preset and the theme's palette and styles. A name that is not a
  bundled design keeps the storefront's default, with a warning in development.

The storefront waits up to 1.5 s for the snapshot and up to 1.5 s more for the design's styles before mounting. When
either arrives later, the theme's design takes over then, on the same page; when the styles do not load, the bundled
design stays.

An own design has the format of a folder here:

```text
assets/presets/<theme>.json        # the light palette, as in client-app/ui-kit/presets/
assets/presets/<theme>.dark.json   # the dark palette
assets/presets/<theme>.scss        # optional preset styles, in @layer vc.preset
designs/<theme>/index.scss         # the wiring, as above; ui-kit's and the app's blocks in one folder
designs/<theme>/design.json        # { "fonts": [<Google Fonts stylesheet URL>, …] }
designs/<theme>/styles.json        # optional: fonts, tokens and shadow (see below)
designs/<theme>/_tokens.scss
designs/<theme>/blocks/*.scss
designs/<theme>/dark/*.scss
```

While the design shows, its `styles.json` replaces the theme's own styles; without the file those styles are dropped.

- The designer preview builds it in the browser (`client-app/plugins/builder-preview/theme-compiler/`, a chunk
  loaded only by the first `themeSources` message): Sass, Tailwind's `@apply` and functions with this
  storefront's config, autoprefixer for its browserslist queries, ui-kit icons inlined. It shows the CSS at once
  unless it breaks a rule Site Builder refuses CSS for, or nothing compiled; then the last safe build stays. A theme
  whose sources compile to no CSS shows and is reported, because Site Builder refuses to save it. It answers the newest
  `themeSources` with `themeBuilt`: the CSS, the sources' hash, the storefront version, the violations (what
  Site Builder refuses, except the values in `styles.json`, which only the server checks) and the hints (the
  [design rules](#checks), which it does not).
- A theme's CSS keeps to the [layers](#the-order) and to its `html[data-design="<theme>"]` (or
  `html[data-preset="<theme>"]` in `vc.preset`), and loads `url()`s only from the asset library or as an image
  `data:` URI. Site Builder refuses a theme that does not; the preview reads the CSS with the same rules. A font from
  the asset library goes in an `@font-face` of the design.
- A theme is built against one storefront version (breakpoints and Tailwind are baked in): after an upgrade the
  designer builds it again before it is published.
- The designer's catalog lists what a theme may use (`theme`, next to `kit`): the layers and blocks;
  `tokens`, only the base ones (fonts, headings, text sizes, line heights, weights, letter spacing, radii, shadows),
  while a theme may also set the component tokens of the [token table](#token-table), such as `--vc-button-radius`, and
  the [page frame](#page-frame)'s `--vc-frame-*`;
  `designs`, the bundled designs (classic first, then each folder of `client-app/designs/` whose name passes
  `yarn check:designs`); and `examples`, per listed design the folder `sb-example` an own design
  starts from, with the storefront's default preset. Classic's is only its base font and radius on `_tokens.scss`.
- The preview's `draft` message names a bundled design in the same `design`, where `null` picks the storefront's default.
  It shows live.

A fork that adds a preset to `tailwind.config.ts` adds it in two more places, or a theme's preview differs from the
storefront: `client-app/plugins/builder-preview/theme-compiler/tailwind.ts`, which builds the preview's styles, and
`readKnownTailwindPresets` in `vite.site-builder-design.ts`, which warns of a preset it does not know.

While an own design shows, `html[data-design]` is its `sb-…` name, and so is `html[data-preset]` unless white labeling
sets the preset. A fork's rules for a bundled design (`html[data-design="soft"]`) or for a preset
(`html[data-preset="mercury"]`) do not match then: see [Customise a design](#customise-a-design).

#### A theme does not show

Check in this order. The storefront logs its `[theme-snapshot]` warnings in development only.

1. **The switch.** `site_builder_enabled` is `true` in `client-app/config/settings_data.json`. It is read at build
   time; without it the storefront does not ask for the snapshot.
2. **The answer.** Find the `ThemeSnapshot` request to `/graphql`. No store setting turns themes off: `themeSnapshot`
   is `null` for a store the backend does not know. Otherwise `content` is JSON with `"format": 1`. After a failed
   request the storefront asks again on the next page, unless the backend refused the query itself.
3. **The design in it.** `design` in `content` names the design; without it the bundled design stays,
   under the theme's palette and styles. A design the storefront cannot read is ignored, and the warning says which part
   is wrong.
4. **`data-design` on `<html>`.** It is the design's name once the design shows. When a bundled design's name is not
   there, the storefront has no such folder in `client-app/designs/`, or the folder's styles did not load.
5. **The stylesheet of an own design.** `<link data-theme-design>` in `<head>` loads it. When it fails, the link is
   removed, the bundled design stays, and the same address is not tried again until the page reloads: look for the
   request under `/api/site-builder/theme/css/`.
6. **White labeling.** Its preset wins over the theme's palette and an own design's preset, and `data-preset` stays its
   name. The design and the theme's styles still apply.
7. **The values.** `<style id="vc-theme-styles">` holds the tokens and the shadow; it is not there when none is set. It
   looks empty in the page's markup, so read `document.getElementById("vc-theme-styles").sheet.cssRules[0].cssText`.
   While an own design shows, they are that design's values, not the theme's. A token missing there is not in
   `core/theme-snapshot/style-tokens.ts`, or is a font the styles do not list.

---

## Recolour with a preset stylesheet

A preset's JSON recolours the whole palette. When one preset needs a block in another colour, it
gets a stylesheet next to its JSON: `<name>.scss` (no underscore: it is an entry, not a partial). The
app downloads it only while that preset is on and mounts after it; Storybook loads it on the Theme
preset switch. A preset without one loads nothing.

The stock presets live in ui-kit, `client-app/ui-kit/presets/`; their stylesheets name kit blocks only.
`client-app/assets/presets/index.ts` adds the theme's own presets to them, bundled in the same folder,
and a `<name>.scss` there may also be named after a stock preset: it recolours app blocks in that preset
and loads after ui-kit's. A preset fetched at runtime from the platform (`/assets/presets/<name>.json`)
cannot have a stylesheet.

The dark JSON already flips the `--color-*` values (neutral included), so the same `var(--color-*)`
in the light block is right in dark too. One exception: the Default and Mercury dark presets, and dark presets built
on them, do not swap `additional` (`additional-50` is the raised panel, `additional-950` stays black), so a light
colour in dark is `neutral-950`, never `additional-950`. Add an `html.dark[data-preset]` rule only for a
deliberately different choice, like the title colour below; the light rules match in dark too, and
the dark rule overrides them. Dark rules live in the same `<name>.scss`, never in a `<name>.dark.scss`.

```scss
@layer vc.preset {
  html[data-preset="mercury"] {
    --vc-widget-bg-color: var(--color-neutral-50);
  }

  html.dark[data-preset="mercury"] {
    .vc-widget__title {
      color: var(--color-primary-200);
    }
  }
}
```

- **Token first, on the preset's `html`:** set the component's public `--vc-*` colour token on
  `html[data-preset="<name>"]` (dark: `html.dark[data-preset="<name>"]`). It is inherited as the
  preset's default, so a block that sets the same token on its own element (an app block, a design's
  block) wins. Never set a component's private variable
  (`--bg-color`, `--text-color`, …).
- Soft's organizations, preferences and account panels, its action menus (`VcActionMenu`, through
  `--vc-action-menu-bg-color`) and its item cards (`VcItemCard`, through `--vc-item-card-bg-color`)
  paint with `--vc-plate-bg-color` (`additional-50` when unset), not
  `--vc-widget-bg-color`, and so do its footer plates in dark, at 72%: a preset that recolours its plates sets only
  `--vc-plate-bg-color`, as paprika does; soft derives `--vc-widget-bg-color` from it, and classic widgets keep
  `additional-50`.
- Soft's plates take their shape from three more plate tokens, set in `designs/soft/_tokens.scss`:
  - `--vc-plate-radius` (1.375rem, from `lg` 1.75rem), the corners: the desktop header plate, its open catalog, the
    footer plates and the home page's and page builder's section plates read it, and soft's `--vc-widget-radius` is
    `var(--vc-plate-radius)`.
  - `--vc-plate-padding-x` (1.5rem, from `lg` 2rem), the side padding: the footer plates and the section plates read
    it, and soft's `--vc-widget-padding-x` is `var(--vc-plate-padding-x)`.
  - `--vc-plate-padding-y` (1.5rem, from `sm` 1.75rem, from `lg` 2.25rem, from `2xl` 2.5rem), the top and bottom
    padding of the section plates only: home's features and CTA, the demo home's plates, and each block that draws a
    plate in a page builder group on the frame (`designs/soft/blocks/`; not in a product or category page's spaced
    group, nor in Builder.io content). Widgets and the header and footer plates do not read it.
  - Set `--vc-widget-*` to change widgets only, `--vc-plate-*` to change every plate, widgets included (padding-y:
    the section plates only).
- Soft's desktop header plate is glass over the canvas, tinted with the header colour `--header-bottom-bg-color`
  (the preset JSON's `color_header_bottom_bg`); in dark with `--vc-plate-bg-color` where the preset sets it, as
  paprika does: its dark header colour is its canvas colour. The glass's own tokens are internal: a preset does not
  set them.
- Soft folds its desktop header while it is pinned to the window's top (`app-header__sticky--stuck`, also
  `bottom-header--stuck` and `mega-menu--stuck`; classic styles none of them). Everything that moves rides
  `--app-header-transition` (soft `_tokens.scss`; `0s` under reduced motion). The pinned bottom header sets
  `--bottom-header-link-label-scale: 0` on its links, which soft's link block reads: `1` shows the caption, `0` folds it.
  A link without an icon (`bottom-header-link--text-only`) sets `1` back on itself: its caption is all it shows.
- Target a block or BEM part only for a part with no token, and set the property itself there: the
  rule sits below the preset's `html` and styles a BEM block, element or modifier, kit (`.vc-*`) or
  app, like `.vc-widget__title` above.
- `vc.preset` sits above `vc.design` (both its sublayers) and below `vc.print`: a preset's token on `html` beats a
  design's token there (`_tokens.scss`), a preset's block rule beats every design's block, and print
  still wins.
- Every rule sits in `@layer vc.preset` and sets colours only: a colour property (`border-color`,
  not the `border` shorthand, which sets a width too) or a colour token.
- **The value rule**, for a preset stylesheet and a design alike: a colour comes only from preset
  variables: `var(--color-*)`, a `_colors.scss` semantic (`--link-color`, …), a public `--vc-*`
  token, and `color-mix()` or `rgb(from …)` of these; `transparent` (also as a colour function
  or hex with alpha 0, `rgb(0 0 0 / 0)` as Tailwind writes it or `#fff0`, but not as the origin
  of `rgb(from …)`), `currentColor` and `inherit` are allowed. No hex, no numeric `rgb()` /
  `hsl()`, no named colours.

`yarn check:designs` checks every preset stylesheet ([Checks](#checks)).

### VcEmptyView colour tokens

In `ui-kit/styles/_ui-kit-tokens.scss` (`theme`): light values on `:root`, dark values on `html.dark`, so a preset
sets them on its `html`, a design on its `html[data-design]` and a fork in `_custom.scss`. `<color>` is each of the eight `color` values:
primary, secondary, accent, neutral, info, success, warning, danger.
A value set on a preset's or design's `html[…]`, or on a selector without `.dark` in `_custom.scss`, holds in dark
too and replaces the dark value: restate the dark value in the same file on that selector with `.dark` added
(`html.dark[data-preset="<name>"]`, a fork's `html.dark`), as `ui-kit/presets/watermelon.scss` does.

| Token | What it changes | Read by | Light | Dark |
| --- | --- | --- | --- | --- |
| `--vc-empty-view-<color>-plate-bg` | The medallion circle of a view in that colour (the variant's, the drawing's own, or `color`) | `.vc-empty-view--color--<color>` | `--color-<color>-100` | 22% of `--color-<color>-500` on `--color-additional-50` |
| `--vc-empty-view-<color>-icon` | The glyph in that medallion | `.vc-empty-view--color--<color>`, into VcIcon's `--vc-icon-color` | `--color-<color>-600`; danger `-500` | 40–45% of `--color-<color>-500` on `--color-neutral-950` |

The block's elements, for a rule a token does not cover: `__inner` (the padding and the size steps; the root is only
the `auto` container), `__media`, `__plate` (the medallion), `__icon`, `__picture` (the drawing), `__content`,
`__text`, `__description`, `__buttons`, `__hint`.

### VcItemCard colour tokens

Each falls back in the component (`theme` holds only the dark values, on `html.dark` in `_ui-kit-tokens.scss`), so a
preset sets them on its `html` and a design on its `html[data-design]`. As above, a hover token set without `.dark`
replaces the dark value too: restate it with `.dark` added, as soft does.

| Token | What it changes | Light | Dark |
| --- | --- | --- | --- |
| `--vc-item-card-bg-color` | The card | `--color-additional-50` | The same |
| `--vc-item-card-border-color` | Its outline | `--color-neutral-200` | The same |
| `--vc-item-card-divider-color` | The line above its footer | `--color-neutral-200` | The same |
| `--vc-item-card-hover-border-color` | The outline of a linked card under the pointer or keyboard focus | The border colour | `--color-neutral-300` |

### Drawing colour tokens

The drawings (`ui-kit/images/empty-states`) paint their objects straight from the palette (`--color-*`); only the
parts below read a token. In `ui-kit/styles/_ui-kit-tokens.scss` (`theme`): light values on `:root`, each drawing
repeating its value as its own fallback, dark values on `html.dark`. A preset sets them on its `html`, a design on its
`html[data-design]` and a fork in `_custom.scss`. Inline SVG only, as VcEmptyView shows them: through `<img>` neither
the tokens nor the palette reach the file, so flat parts drop out and gradient parts render black.
A value set on a preset's or design's `html[…]`, or on a selector without `.dark` in `_custom.scss`, holds in dark
too and replaces the dark value: restate the dark value in the same file on that selector with `.dark` added
(`html.dark[data-preset="<name>"]`, a fork's `html.dark`), as `ui-kit/presets/watermelon.scss` does.

| Token | Part painted | Light | Dark |
| --- | --- | --- | --- |
| `--vc-drawing-backdrop-color` | The disc behind a drawing | `--color-secondary-200` | Not set: the light value |
| `--vc-drawing-shadow-color` | The ground shadow under a drawing's object | `--color-secondary-400` | 30% of `--color-secondary-500` on `--color-secondary-200` |
| `--vc-drawing-surface-color` | The white parts (paper, labels, screens) | `--color-additional-50` | `--color-neutral-950` |
| `--vc-drawing-highlight-color` | The parts that stay light (card faces, receipt lines, calendar cells, lens glare) | `--color-secondary-200` | 42% of `--color-secondary-500` on `--color-neutral-950` |
| `--vc-drawing-pale-highlight-color` | The lighter ones next to them (catalog slots, lens glass) | `--color-secondary-100` | 22% of `--color-secondary-500` on `--color-neutral-950` |
| `--vc-drawing-tinted-highlight-color` | A light part in the primary hue (box tape) | `--color-primary-100` | 30% of `--color-primary-500` on `--color-neutral-950` |
| `--vc-drawing-tinted-pale-highlight-color` | A lighter one (the missions star) | `--color-primary-50` | 12% of `--color-primary-500` on `--color-neutral-950` |
| `--vc-drawing-tinted-backdrop-color` | The primary disc (dashboard-hidden, quotes) | `--color-primary-200` | 22% of `--color-primary-500` on `--color-additional-50` |
| `--vc-drawing-tinted-shadow-color` | Its ground shadow | `--color-primary-400` | 32% of `--color-primary-500` on `--color-additional-50` |
| `--vc-drawing-error-backdrop-color` | The danger disc (access-denied, account-blocked, error) | `--color-danger-100` | 26% of `--color-danger-500` on `--color-additional-50` |
| `--vc-drawing-error-shadow-color` | Its ground shadow | `--color-danger-200` | The error backdrop with 30% of `--color-additional-50` |
| `--vc-drawing-pale-shadow-color` | A lighter ground shadow (nothing-found, sales-reps, tasks) | `--color-secondary-300` | 60% of `--color-secondary-500` on `--color-secondary-200` |
| `--vc-drawing-badge-color` | The plus badge (members) | `--color-success-500` | `--color-success-400` |

Stock presets that set them, in `client-app/ui-kit/presets/<name>.scss`: `black-gold` and `purple-pink` in dark set the
backdrop to `--vc-drawing-tinted-backdrop-color`, and `--vc-drawing-shadow-color` and `--vc-drawing-pale-shadow-color`
to `--vc-drawing-tinted-shadow-color`; `watermelon` gives the light backdrop `--color-secondary-100` and restates
`--color-secondary-200` in dark.

---

## Modules and remote plugins

- **An in-tree module or app block** (`modules/`, `shared/`, `pages/`) is restyled like any block: in a design's
  `blocks/<block>.scss` or a preset's `<preset>.scss`. The cost: that file names a block that leaves with the
  module, so delete it with the module and search both places for the module's block names
  ([what `check:designs` catches](#checks)).
- **A Module Federation remote** (a plugin such as sales-rep) styles itself only with host kit components, host
  `--vc-*` tokens and preset variables (`--color-*`), and it styles only its own blocks. The kit components and the
  utilities of `@vc-frontend/core/tailwind-preset` read those tokens, so every design and preset reaches the remote.
  Its CSS belongs in the `plugins` layer; until VCST-5760 moves it there, it is unlayered and beats every layered host
  rule it matches.
- Host designs and presets never target a remote's blocks: the remote ships on its own schedule. This is a
  review rule: `check:designs` knows host blocks only, so a remote's block next to or above a host class passes.
  The remote's design documentation lives in its own repository; for the pilot remote, sales-rep, that is
  `VirtoCommerce/vc-module-sales-rep`.

---

## Shape and typography tokens

A design changes radii, shadows and type through tokens, never through templates. Three tiers,
each falling back to the one below and ending at today's value:

```
component  --vc-button-radius            (per component, added in its own task)
   ↓ var(…, role or scale)
role       --vc-base-font-family, --vc-heading-font-style …
   ↓ var(…, scale)                       (only where a role maps to a step)
scale      --vc-radius-md, --vc-font-size-sm …   ← read by the Tailwind utilities
   ↓ var(…, literal)
literal    today's value: the fallback in ui-kit/tailwind-preset.ts (typed there or taken from
           Tailwind's defaultTheme) or in a role rule
```

**Classic sets no scale or role token**, except `--vc-radius`. Their values exist only as `var()`
fallbacks, so classic output does not change and a design sets only what differs.

`--vc-radius` (the default control radius) predates the tiers. Classic sets it to `0.5rem` on
`:root` in `ui-kit/styles/_ui-kit-tokens.scss`, components read it directly, and it is not chained to a scale step:
setting `--vc-radius-*` does not move it. A design that changes control radii sets `--vc-radius`
itself.

### Naming

- **Scale: `--vc-<property>-<tailwind key>`**, the key spelled as in Tailwind, lower case,
  `DEFAULT` → `default`: `--vc-radius-<k>`, `--vc-shadow-<k>-<n>` (one token per shadow part, from
  1), `--vc-font-size-<k>`, `--vc-line-height-<k>`, `--vc-font-weight-<k>`,
  `--vc-letter-spacing-<k>`. `--vc-line-height-<k>` holds both the line height bundled with a font
  size (`xxs`…`8xl`) and the `leading-*` keys (`3`…`10`, `none`, `tight`…); never add a t-shirt key
  to `lineHeight`.
- To drop a shadow part a design does not need, set it to `0 0 #0000`, never `none`: `none` is
  invalid inside a shadow list and voids the whole `box-shadow`, rings included.
- `shadow-<colour>` utilities keep classic geometry in every design: Tailwind builds
  `--tw-shadow-colored` from each part's fallback, not from the token.
- **Role and component: `--vc-<owner>-<property>`**: `--vc-base-font-family`,
  `--vc-heading-font-family`, `--vc-heading-text-transform`, `--vc-button-radius`. The only
  exception is the older `--vc-radius`, a bare property name.
- **App block: `--<block>-<property>`**, without `vc-`, which marks the ui-kit:
  `--badges-wrapper-radius`.
- **Font family** has roles only (`base`, `heading`, also the utilities `font-base` and
  `font-heading`), no primitive tokens named after a font. `font-lato` stays a literal Lato for
  places that must stay classic (print).

### Roles

`_typography-roles.scss` is shared by the app and Storybook preflights:

- **base**: `html` uses `font-base` (`--vc-base-font-family`, falling back to Lato).
- **heading**: bare `h1`–`h6` use `font-heading` and read `--vc-heading-font-weight`,
  `--vc-heading-font-style`, `--vc-heading-text-transform` and `--vc-heading-letter-spacing`.
  Every heading token, `--vc-heading-font-family` included, falls back to `inherit`, so
  `font-heading` and a bare heading resolve to the same font family; weight, style, case and
  spacing come only from the h1–h6 rule. Utilities and component styles still win over
  the heading rule. A component with a heading face (a price, a title) uses `font-heading` or a
  component token that ends at the role.
- Italic and text case have no Tailwind scale, so they exist only as role tokens.

### Token table

This table lists every shape and typography token the styles read. Colour tokens are not here:
colours come from the preset. `scripts/design-token-table.test.ts` fails when the Tailwind theme
or a `.vue` or `.scss` file under `client-app/` (outside `designs/`, tests and stories) reads a token
this table does not list, or the table lists one the code does not read.

| Token | What it changes | Classic value |
| --- | --- | --- |
| `--vc-radius` | The default control radius; most component radius tokens below fall back to it | `0.5rem`, on `:root` in `ui-kit/styles/_ui-kit-tokens.scss` |
| `--vc-radius-<key>` | The `rounded-<key>` utilities (`rounded` for `default`); `rounded-none` and `rounded-full` have no token | `sm` 0.125rem · `default` 0.25rem · `md` 0.375rem · `lg` 0.5rem · `xl` 0.75rem · `2xl` 1rem · `3xl` 1.5rem |
| `--vc-shadow-<key>-<n>` | Part `<n>` (from 1) of the `shadow-<key>` utility (`shadow` for `default`). Parts: `default` 2 · `0` 2 · `sm` 1 · `md` 2 · `lg` 2 · `xl` 2 · `2xl` 1 · `inner` 1 | That part of `boxShadow.<key>` in `ui-kit/tailwind-preset.ts`; `default` is Tailwind's own `0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)` |
| `--vc-font-size-<key>` | The font size of `text-<key>` | `xxs` 0.625rem · `xs` 0.75rem · `sm` 0.875rem · `base` 1rem · `lg` 1.125rem · `xl` 1.25rem · `2xl` 1.5rem · `3xl` 1.875rem · `4xl` 2.25rem · `5xl` 3rem · `6xl` 3.75rem · `7xl` 4.5rem · `8xl` 6rem |
| `--vc-line-height-<key>` | The line height `text-<key>` sets (`xxs`…`8xl`), and the `leading-<key>` utilities | `xxs` 0.75rem · `xs` 0.875rem · `sm` 1.125rem · `base` 1.25rem · `lg` 1.375rem · `xl` 1.75rem · `2xl` 2rem · `3xl` 2.25rem · `4xl` 2.5rem · `5xl` 3rem · `6xl` 3.75rem · `7xl` 4.5rem · `8xl` 6rem; `3` 0.75rem to `10` 2.5rem in 0.25rem steps · `none` 1 · `tight` 1.25 · `snug` 1.375 · `normal` 1.5 · `relaxed` 1.625 · `loose` 2 |
| `--vc-font-weight-<key>` | The `font-<key>` weight utilities | `thin` 100 · `extralight` 200 · `light` 300 · `normal` 400 · `medium` 500 · `semibold` 600 · `bold` 700 · `extrabold` 800 · `black` 900 |
| `--vc-letter-spacing-<key>` | The `tracking-<key>` utilities | `tighter` -0.05em · `tight` -0.025em · `normal` 0em · `wide` 0.025em · `wider` 0.05em · `widest` 0.1em |
| `--vc-base-font-family` | The page font: `html` and the `font-base` utility | `Lato, sans-serif` |
| `--vc-heading-font-family` | The font of bare `h1`–`h6` and the `font-heading` utility | `inherit` |
| `--vc-heading-font-weight` | The weight of bare `h1`–`h6` | `inherit` |
| `--vc-heading-font-style` | Italic or upright bare `h1`–`h6` | `inherit` |
| `--vc-heading-text-transform` | The letter case of bare `h1`–`h6` | `inherit` |
| `--vc-heading-letter-spacing` | The letter spacing of bare `h1`–`h6` | `inherit` |
| `--vc-action-menu-radius` | VcActionMenu panel corners | `var(--vc-radius)` |
| `--vc-alert-radius` | VcAlert corners | `var(--vc-radius)` |
| `--vc-badge-radius` | VcBadge corners | `var(--vc-radius)` |
| `--vc-button-radius` | VcButton corners. VcInput and VcDateRangeInput set it on themselves for their buttons (see [Two ways a design changes the look](#two-ways-a-design-changes-the-look)) | `var(--vc-radius)` |
| `--vc-button-text-transform` | VcButton letter case (sizes `sm`, `md`, `lg`; `xxs` and `xs` ignore it) | `none` |
| `--vc-calendar-radius` | VcCalendar corners | `var(--vc-radius)` |
| `--vc-calendar-day-radius` | VcCalendar day cell corners | `var(--vc-radius)` |
| `--vc-chip-radius` | VcChip corners | `var(--vc-radius)` |
| `--vc-dialog-radius` | VcDialog corners | `var(--vc-radius)` |
| `--vc-dropdown-menu-radius` | VcDropdownMenu corners | `var(--vc-radius)` |
| `--vc-file-picker-radius` | VcFilePicker corners | `var(--vc-radius)` |
| `--vc-file-uploader-radius` | VcFileUploader corners | `var(--vc-radius)` |
| `--vc-input-label-font-size` | Field caption font size: VcInput, VcSelect, VcTextarea, VcDateRangeInput and VcDateRangePicker set it as `--vc-label-font-size` on their VcLabel | Not set: the label's own size |
| `--vc-input-label-line-height` | Field caption line height, as `--vc-label-line-height`, beside `--vc-input-label-font-size` | Not set: the label's own line height |
| `--vc-input-radius` | VcInput and VcDateRangeInput corners | `var(--vc-radius)` |
| `--vc-item-card-hover-shadow` | VcItemCard shadow while a linked card is hovered or its link has keyboard focus | The `shadow-md` parts: `var(--vc-shadow-md-1), var(--vc-shadow-md-2)`; none in dark mode |
| `--vc-item-card-radius` | VcItemCard corners | `var(--vc-radius)` |
| `--vc-label-font-size` | VcLabel font size, when no `size` prop is set | Not set: the size from the label's field, `md` (`var(--vc-font-size-base)`) by default |
| `--vc-label-line-height` | VcLabel line height, when no `size` prop is set | Not set: the line height of that size |
| `--vc-markdown-render-radius` | VcMarkdownRender corners | `var(--vc-radius)` |
| `--vc-menu-item-radius` | VcMenuItem row corners | Not set: the root's radius (`inherit`), none by default |
| `--vc-pagination-page-radius` | VcPagination page number corners | The `rounded` step: `var(--vc-radius-default)`, 0.25rem |
| `--vc-plate-radius` | Plate corners: soft's VcWidget, through `--vc-widget-radius`, and soft's header and footer plates | Not set: classic reads it nowhere |
| `--vc-popover-radius` | VcPopover corners. VcTooltip and VcDropdownMenu set it on their popover; VcActionMenu does not read it | `var(--vc-radius)` |
| `--vc-product-card-radius` | VcProductCard corners | `var(--vc-radius)` |
| `--vc-product-image-radius` | VcProductImage corners | `var(--vc-radius)` |
| `--vc-product-price-font-size` | VcProductPrice font size | `var(--vc-font-size-base)`; its size modifiers set their own |
| `--vc-product-price-line-height` | VcProductPrice line height | `1.335` |
| `--vc-product-title-font-size` | VcProductTitle font size | Not set: the inherited size; `var(--vc-font-size-sm)` inside VcProductCard |
| `--vc-property-font-size` | VcProperty font size | `0.75rem` |
| `--vc-range-calendar-radius` | VcRangeCalendar corners | `var(--vc-calendar-radius)` |
| `--vc-range-calendar-day-radius` | VcRangeCalendar day cell corners | `var(--vc-calendar-day-radius)` |
| `--vc-select-radius` | VcSelect corners | `var(--vc-radius)` |
| `--vc-select-dropdown-radius` | VcSelect dropdown corners | `var(--vc-dropdown-menu-radius)` |
| `--vc-sortable-grabbed-shadow` | VcSortable item shadow while held, in handle mode | The `shadow-xl` parts: `var(--vc-shadow-xl-1), var(--vc-shadow-xl-2)` |
| `--vc-stat-widget-radius` | VcStatWidget corners | `var(--vc-radius)` |
| `--vc-tab-switch-radius` | VcTabSwitch corners | `var(--vc-radius)` |
| `--vc-tab-switch-font-weight` | VcTabSwitch weight | `var(--vc-font-weight-bold)`, 700 |
| `--vc-tab-switch-checked-font-weight` | VcTabSwitch weight when checked; a `label` prop keeps its width | `var(--vc-tab-switch-font-weight)` |
| `--vc-tab-switch-checked-shadow` | VcTabSwitch shadow when checked | The `shadow-md` parts: `var(--vc-shadow-md-1), var(--vc-shadow-md-2)` |
| `--vc-tab-switch-group-radius` | VcTabSwitchGroup corners | `var(--vc-radius)` |
| `--vc-table-radius` | VcTable corners | `var(--vc-radius)` |
| `--vc-table-title-font-size` | VcTable header font size | `var(--vc-font-size-sm)`, 0.875rem |
| `--vc-textarea-radius` | VcTextarea corners | `var(--vc-radius)` |
| `--vc-tile-button-radius` | VcTileButton corners | `var(--vc-radius)` |
| `--vc-tooltip-radius` | VcTooltip corners | `var(--vc-radius)` |
| `--vc-typography-font-size` | VcTypography font size | Not set: each `variant` sets its own |
| `--vc-typography-font-weight` | VcTypography weight | Not set: 700 for `h1`–`h6`, 400 for `base` |
| `--vc-typography-letter-spacing` | VcTypography heading letter spacing | Not set: `var(--vc-letter-spacing-wide)` (0.025em) for `h1`–`h3`, `var(--vc-heading-letter-spacing)`, else inherited, for `h4`–`h6` |
| `--vc-typography-line-height` | VcTypography line height | Not set: inherited |
| `--vc-typography-text-transform` | VcTypography letter case | Not set: `uppercase` for `h1`–`h6`, `none` for `base` |
| `--vc-variant-picker-radius` | VcVariantPicker corners | `var(--vc-radius)` |
| `--vc-widget-radius` | VcWidget corners | `var(--vc-radius)` |
| `--vc-widget-shadow` | VcWidget shadow | The `shadow-md` parts: `var(--vc-shadow-md-1), var(--vc-shadow-md-2)`; none in dark mode |
| `--vc-widget-title-font-weight` | VcWidget title weight | `var(--vc-heading-font-weight, var(--vc-font-weight-bold))`, 700 |
| `--vc-widget-title-letter-spacing` | VcWidget title letter spacing | `var(--vc-heading-letter-spacing)`, else inherited |
| `--vc-widget-title-text-transform` | VcWidget title letter case | `var(--vc-heading-text-transform, uppercase)` |
| `--vc-image-gallery-radius` | Product image gallery: the corners of the images and thumbnails (`shared/catalog/components/image-gallery.vue`) | `var(--vc-radius)` |
| `--badges-wrapper-radius` | Product badges: the bottom-right corner of their wrapper (`shared/catalog/components/badges-wrapper.vue`) | `calc(var(--vc-radius) + 2px)` |

A size outside the table: `--vc-scrollbar-size` (`0.375rem`, on `:root` in `ui-kit/styles/_ui-kit-tokens.scss`) is the
thickness of VcScrollbar's bars where the browser draws `::-webkit-scrollbar` (Chromium, desktop Safari). Firefox keeps
its thin bar, and iOS/iPadOS Safari draws overlay bars although it passes `@supports selector(::-webkit-scrollbar)`.
Set it on `:root` or in a design's `_tokens.scss`; the account menu panel reads it to centre its bar in the card's
end padding.

Two spacings outside the table: `--vc-item-card-padding` (`0.875rem`), VcItemCard's inner padding, and
`--vc-table-mobile-cards-gap` (`0.75rem`), the gap between the cards of a VcTable with `mobileCards`.

### Where a design's value goes

- **Token values:** in the design's `_tokens.scss` (`client-app/designs/<name>/`), on
  `html[data-design="<name>"]`; dark values (shadows, colours) on `html.dark[data-design="<name>"]` in the
  same file. Which token changes what: the [token table](#token-table). A value that changes with
  the viewport goes in `@media (width >= theme("screens.<name>"))` inside the same rule.
- **Shadows** keep their step's colour: black `rgb(0 0 0 / …)` for the default `shadow` step (from
  Tailwind's defaultTheme) and for the plate shadow `--vc-plate-shadow`, `rgb(from var(--color-additional-950) …)`
  for the others. A design changes geometry and alpha; a colour it sets comes only from preset variables.
- **Fonts:** a design lists its font stylesheet URLs in its `client-app/designs/<name>/design.ts`;
  they load only while that design is on. The link is not awaited, so fonts never hold back the
  mount. Classic's Lato is linked in `index.html`.
- **Fork:** set token values in `_custom.scss` ([Customise a design](#customise-a-design)); it is
  unlayered, so it beats our `theme` layer in every design. To load other fonts for a design, list
  them in `client-app/designs/custom-fonts.ts`. Presets stay colour-only.
- **Theme (Site Builder):** a merchant's theme sets fonts, tokens and the shadow without a release.
  `core/theme-snapshot/style-tokens.ts` lists the tokens it may set, each with the type of its value and a level:
  `basic` tokens are fields of the Site Builder designer, `advanced` ones are for AI agents. The storefront sends the
  list to the designer, the server checks each value by its type, and `core/theme-snapshot/styles.ts` writes the values
  to `<style id="vc-theme-styles">`: unlayered, so they beat a design's tokens, and a token the component sets on its
  own element stays. They also beat a fork's `:root` values in `_custom.scss`: both are unlayered, and this element
  comes later in the document. A fork's values on `html[data-design="<name>"]` still win, but only while that design
  shows: another design the theme brings replaces `data-design`. See the Site Builder module's
  `docs/theme-styles.md`.

### Adding a token

- **A role:** a rule or token `--vc-<role>-<property>` whose fallback is a scale token or today's
  value, so classic computes the same; add it to `_typography-roles.scss` when bare elements use it.
  A family role is also a `fontFamily` key in `ui-kit/tailwind-preset.ts`: run `yarn build:core-types`
  and commit everything it changes; `yarn validate:core-types` checks the result.
- **A component token:** `--vc-<component>-<property>: var(<role or scale token>, <value>)` in
  the component, in that component's task.
- **A scale:** wrap the Tailwind key in `ui-kit/tailwind-preset.ts` with `vcToken` (or `tokenizeScale`),
  keeping today's value as the fallback, then run `yarn build:core-types` and commit everything it
  changes; `yarn validate:core-types` checks the result. Existing tokens do not change.
- Arbitrary values (`rounded-[3px]`, `text-[--x]`) bypass the scale and stay literal.
- Every new shape or typography token gets its row in the [token table](#token-table):
  `scripts/design-token-table.test.ts` fails until it has one.
- A token a theme may set goes into `core/theme-snapshot/style-tokens.ts` too, as `basic` when a person would set it by
  hand. Leave out a token our own components set: the theme's value would not reach it. A `basic` token also needs its
  label in the Site Builder module's locales, else the designer shows the token's name as words.

---

## Page frame

`VcFrame` (`ui-kit/components/templates/frame/`) is the page frame of both app layouts, `main-layout` and
`secure-layout`: the header slot, `<main id="main-content">` with the page, and the footer. The header slot has no
wrapper, so a sticky header piece sticks for the whole page. The skip links target `#main-content` and AppFooter's
`#footer`. In each layout the sticky header's height is published as `--vc-app-header-height` (by AppHeader and
MobileHeader in the main layout, by the secure header in the secure layout) and read by `html { scroll-padding-top }`
(`main.scss`), so a jump stops below the header; `main`'s `scroll-margin-block-start` keeps the frame's space above
the page. The catalog's toolbar reads it too: pinned on a phone, it sticks at that offset, flush under the header
(`shared/catalog/components/category.vue`).

The frame owns the space around the page through the `--vc-frame-*` tokens. Classic sets none: each token falls back
to its Classic value in the table below; soft sets them in `designs/soft/_tokens.scss`, its canvas from the app's page colour, `--vc-frame-bg-color: var(--body-bg-color, var(--color-body-bg, var(--color-neutral-50)))`. Set them on `:root` or `html`
(a design: `html[data-design="<design>"]`); a fork sets them in `_custom.scss`, which beats a design's values. Two are
set on a layout's class instead, and a fork changes them there (notes below the table): `--vc-frame-main-min-height`
on `.main-layout`, and soft's `--vc-frame-footer-offset-bottom` under the full footer on `.main-layout--full`: a value
on `:root` or `html` does not reach them. The
frame does not style the header or the footer: they keep their own look. VcFrame sets the space above the header and
below the footer. VcFrame publishes the header width, `--vc-frame-header-width` =
`min(100% - 2 × --vc-frame-header-offset-x, --vc-frame-max-width)`; `100%` resolves where it is read. The header slot
has no wrapper, so each header piece sets `inline-size: var(--vc-frame-header-width, 100%)` with auto margins itself;
a fork's own header does the same. The `100%` keeps a header outside VcFrame full width. The frame sizes the footer the
same way, with `--vc-frame-footer-offset-x`.

| Token | What it changes | Read by | Classic | Soft |
| --- | --- | --- | --- | --- |
| `--vc-frame-bg-color` | The page canvas: behind the page, in the spaces between header, page and footer, in the overscroll area | VcFrame's root, on screen (print resets it); `body` for the overscroll area outside the frame (`main.scss`, screen). Set it on `:root` or `html` to fill the overscroll area too: a value on a layout class or `.vc-frame` paints the frame but never reaches `body` | Not set: transparent | `var(--body-bg-color, var(--color-body-bg, var(--color-neutral-50)))` |
| `--vc-frame-padding-x` | The page's side space: `--vc-container-px` of every VcContainer in the page | VcFrame's `main` | Not set: the container's own 24px, `lg` 32px, `2xl` 48px | 12px · `sm` 24px · `lg` 32px |
| `--vc-frame-max-width` | The content column: `--vc-container-max-width` of every VcContainer in the page | VcFrame's `main` | Not set: the container's own 87.75rem (1404px) | 118.75rem (1900px) |
| `--vc-frame-gap` | The value of the four vertical spaces below (above and below the header, above and below the footer) when they are not set | VcFrame | Not set: 0 | 13px · `sm` 26px |
| `--vc-frame-header-offset-top` | The space above the header | VcFrame's `::before` | Not set: `--vc-frame-gap`, else 0 | 6px at every width, a whole pixel: the main layout's transparent strip sits above the plate and adds its own air; the secure header and the main layout's minimal and blank chrome have no strip and get the same 6px |
| `--vc-frame-header-offset-x` | The header's distance from the window's sides; never wider than the content column (`--vc-frame-max-width`) | VcFrame, into `--vc-frame-header-width`, which the desktop header rows (`app-header.vue`), the mobile header and the secure header read | Not set: `0px` | The side space; from 1964px the header lines up with the 1900px column |
| `--vc-frame-header-offset-bottom` | The space between the header and the page | VcFrame's `main` | Not set: `--vc-frame-gap`, else 0 | Not set: the gap |
| `--vc-frame-main-min-height` | The page's minimum height | VcFrame's `main` | `auto`; `main-layout` sets `60vh` on `.main-layout` | As classic |
| `--vc-frame-footer-offset-top` | The space between the page and the footer | VcFrame's `main` | Not set: `--vc-frame-gap`, else 0 | Not set: the gap |
| `--vc-frame-footer-offset-x` | The footer's distance from the window's sides; never wider than the content column (`--vc-frame-max-width`) | VcFrame's footer wrapper (`inline-size`) | Not set: `0px` | As the header |
| `--vc-frame-footer-offset-bottom` | The space below the footer | VcFrame's root (`padding-block-end`) | Not set: `--vc-frame-gap`, else 0 | Not set: the gap; under the full footer `--vc-frame-footer-offset-x`, the side space: 12px · `sm` 24px · `lg` 32px (`.main-layout--full`) |

- VcFrame sets the container's own tokens on its `main`, so a design or a fork that sets the side space or the column
  moves every VcContainer in the page, nested ones included; a container's `no-padding` or `max-width` prop still
  wins.
- When a design or a fork sets the gap, VcContainers in the page drop their own top and bottom padding (24px; bottom
  36px from `md`); `--vc-frame-header-offset-bottom` or `--vc-frame-footer-offset-top` set alone drops only the
  padding on its side. The frame's space replaces it. A page that sets its container's padding itself keeps it (cart
  and shared lists below `lg`, the brand page's top container).
- A container token set above the frame (`:root { --vc-container-px: … }` in `_custom.scss`, or a design's) keeps
  priority over the frame's values, and so does one a page sets on its own wrapper.
- A fork that sets `--vc-frame-max-width` also narrows the header and footer.
- `--vc-frame-max-width`, `--vc-frame-header-offset-x` and `--vc-frame-footer-offset-x` take a length: `0px`, not
  `0`, and not `none`. The header and footer widths put them in `min()`, where a bare `0` is a number and `none` is no
  value: the width falls back to `auto` and the header or footer shrinks to its content.
- `--vc-frame-main-min-height` is set on the layout's class, not on `:root`: the secure layout has no minimum. A fork
  changes it on `.main-layout`.
- Soft's 6px above the header reaches the layouts with no strip too: the secure header and the main layout's minimal
  and blank chrome. A fork that wants the gap there below `lg` sets `--vc-frame-header-offset-top: var(--vc-frame-gap)`
  on `.secure-layout, .main-layout:not(.main-layout--full)` inside `@media screen and (width < theme("screens.lg"))`;
  from `lg` they keep 6px, as the desktop header does.
- Soft closes the page on the footer's side space only below the full footer: `designs/soft/blocks/main-layout.scss`
  sets `--vc-frame-footer-offset-bottom: var(--vc-frame-footer-offset-x)` on `.main-layout--full`, the main layout
  while it draws its header and footer, so a fork that moves the footer's sides moves this space too. The secure
  layout's compact footer and a page without a footer keep the gap. A fork sets its own space below the full footer on
  `.main-layout--full` inside `@media screen`: outside it, the rule beats VcFrame's print reset too.
- Print gets the classic frame in every design: VcFrame resets the `--vc-frame-*` canvas, side space, column, gap
  and header and footer offsets in `@media print`, a fork's values on `:root` or `html` included (a fork's rule on the
  frame itself, `.vc-frame` or a layout's class, beats the reset, so it goes inside `@media screen`); a container token
  set above the frame still applies (on paper `ui-kit/styles/print/atoms/vc-container.scss` sets the container's own padding to 0; a page's
  padding utility, such as the cart's, still applies). A fork keeps its own print frame with a `.vc-frame` rule inside `@media print` in
  `_custom.scss`: its column and gaps apply on paper; its side space does not, because print sets the containers'
  padding to 0.
- VcContainer paints its own background over the canvas (its `bg-color` prop, else `--vc-container-bg-color`, which
  defaults to `--body-bg-color`; nothing when `has-bg-image` is false), with the hexagon pattern on top. Soft paints
  neither: `--vc-container-bg-color` is `transparent` (`designs/soft/_tokens.scss`) and `designs/soft/blocks/vc-container.scss` hides the
  `__bg` layer, so the canvas shows everywhere, also behind a container given a `bg-color`. In classic, a fork that
  sets `--vc-frame-bg-color` alone sees it only around the containers: for one colour everywhere, set
  `--vc-container-bg-color` to the same value.

### Sidebar and content (VcLayout)

`VcLayout` (`ui-kit/components/templates/layout/`) puts a sidebar beside the content from `md`; below `md` they stack
with no gap. Two tokens set its column and gap. A page sets them on its own VcLayout through a class of its block; a
design sets them in that block's file (soft's catalog listing: `.category__layout` in `designs/soft/blocks/category.scss`).

| Token | What it changes | Classic |
| --- | --- | --- |
| `--vc-layout-sidebar-width` | The sidebar's width, from `md` | Not set: left 13rem · `xl` 15rem; right 16rem · `xl` 18rem |
| `--vc-layout-gap` | The space between the sidebar and the content, from `md` | Not set: 0.75rem · `xl` 1.25rem |

---

## Checks

```bash
yarn check:designs                    # every folder in client-app/designs/, a fork's too, and every preset stylesheet (no build needed)
yarn build && yarn check:css-layers   # built CSS: layer names and order (dist/, lazy chunks too)
yarn check:css-important              # no !important in client-app/ and index.html (no build needed)
```

`scripts/check-designs.ts` compiles every `.scss` file of each design with Sass and Tailwind, as the
build does, and checks the CSS it emits, so nesting, `$x: &` captures and `@apply` are read as they
ship. The rules themselves are in `client-app/core/utilities/design/rules.ts`. A problem is reported at
the source line that wrote it, except a file `index.scss` loads out of its place: that is reported
once, at the file's `meta.load-css` line in `index.scss`. A missing
`client-app/designs/`, `client-app/ui-kit/presets/` or `client-app/assets/presets/` folder fails the check, and
so does any file under `client-app/ui-kit/styles/designs/`: ui-kit holds no design. The tests are in
`scripts/check-designs.test.ts`.

| Rule | Rejected |
| --- | --- |
| The folder name is lowercase words (`a-z`, `0-9`) joined by single hyphens, at most 40 characters, does not start with `sb-` and is not `classic` | `My-Brand`, `acme--dark`, `sb-dark`, `classic` |
| The folder holds only what the [tree](#designs) shows; dotfiles (`.DS_Store`, `.gitkeep`) are ignored | `extra.scss`, a `notes/` folder |
| `blocks/` and `dark/` hold `.scss` files directly, each named after a block of a component | `blocks/layout/footer-links.scss`, `blocks/notes.md`, `blocks/nothing.scss` |
| A ui-kit block's files (`blocks/vc-*.scss`, `dark/vc-*.scss`) are loaded in `vc.design.kit`, every other block's in `vc.design.app` | `blocks/vc-widget` loaded in `@layer vc.design.app` |
| `index.scss` and `_tokens.scss` write the folder's name in `data-design` | `data-design="soft"` in `mybrand/` |
| `_tokens.scss` sets only custom properties, only on `html[data-design="<name>"]` or `html.dark[data-design="<name>"]` | `:root { … }`, `html[data-design="<name>"] .x { … }`, `margin: 0` |
| `_tokens.scss` sets no private variable, colour or not: only `--vc-*`, `--tw-*` and a block's own `--<block>-*` that holds no colour (`--app-header-transition`) | `--size: 1rem`, `--color-primary-500: …` |
| A colour comes only from preset variables, in every design file. A colour is `color`, `fill`, `stroke` and every `…-color` property; the shorthands `background`, `border` and its sides, `outline`, `column-rule`, `text-decoration`, `text-emphasis`, `box-shadow`, `text-shadow`, `-webkit-text-stroke`, `filter` and `backdrop-filter`, also with a `-webkit-` or `-moz-` prefix (`-webkit-box-shadow`, `-webkit-border-before`), when they hold one; a gradient with a colour in it; Tailwind's gradient stops and colour opacities; a custom property named as a colour token (its name contains `color` or `bg` or ends in `-text`, `-border` or `-icon`; Tailwind's `--tw-shadow-colored` excepted); a `--vc-*` or `--tw-*` custom property whose value holds a colour, whatever its name (`--vc-brand`, the `--tw-shadow` of `@apply shadow-[…]`), and so an app block's own token in its block's files (next row); and a shadow token (`--vc-widget-shadow`, `--vc-shadow-<key>-<n>`), where the default step's parts may keep Tailwind's black `rgb(0 0 0 / …)`, also in a `var(--vc-shadow-default-<n>, …)` fallback (`@apply shadow`, `theme("boxShadow.DEFAULT")`), and so may the theme's `drop-shadow-*` steps (`--tw-drop-shadow`; an arbitrary `drop-shadow-[…]` may not) and the plate shadow `--vc-plate-shadow` (no other name, not `--vc-plate-shadow-1`). Its value reads only `--color-*`, the `_colors.scss` semantics and the app blocks' own tokens the design sets in their block's files and `--vc-*` (Tailwind's `--tw-*` too), mixed by `color-mix()` or `rgb(from …)`, besides the keywords and a colour with alpha 0 (`transparent`, `rgb(0 0 0 / 0)`, `#fff0`, `#ffffff00`, Tailwind's `#0000`), except as a relative colour's origin, also through a `var()` fallback, as the relative colour sets its own alpha. A custom property named as a colour token whose value holds no colour (`--title-text: 1rem`) is not one, and a function named like a colour (`tan()`) holds none | `color: red`, `border-top-color: red`, `background: #fff`, `border: 1px solid red`, `box-shadow: 0 0 1px red`, `text-shadow: 0 0 2px rgb(0 0 0)`, `fill: var(--x)`, `color: color-mix(in srgb, var(--color-primary-500), white)`, `--vc-x-bg: red`, `--vc-widget-shadow: 0 6px 20px red`, `--vc-x-plate-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.5)`, `--vc-brand: #e30613`, `@apply shadow-[0_2px_10px_rgba(0,0,0,0.1)]`, `filter: drop-shadow(0 0 4px red)`, `-webkit-box-shadow: 0 0 4px red`, `-webkit-border-before: 1px solid red`, `@apply drop-shadow-[0_0_40px_rgb(0_0_0/1)]`, `color: rgb(from rgb(227 6 19 / 0) r g b / 1)`, `color: rgb(from transparent r g b / 1)` |
| No private variable carries a colour, whatever its name: a custom property other than `--vc-*`, `--tw-*` and, in an app block's `blocks/<block>.scss` and `dark/<block>.scss` of the design's own folder, the block's own `--<block>-*`. | `--text-color: var(--color-primary-500)`, `--shadow: 0 0 4px #f00`, `--footer-links-bg-color: var(--color-primary-500)` in `_tokens.scss` or another block's file |
| A block or dark file names no `html` and no `[data-design]` | `html .footer-links` |
| A block or dark file names no `.dark`: it is on `<html>`, so below the design's `html` it never matches; dark rules go in `dark/<block>.scss`, where `index.scss` adds `.dark` | `.dark .footer-links`, `.dark &` |
| No `@apply` variant that styles an ancestor or sibling (`group-*`, `peer-*`): it puts a selector before `html[data-design]` and never matches; write the rule out | `@apply group-hover:underline`, `@apply peer-checked:underline` |
| Every rule of a block or dark file styles a component's block, its own or another one: its last compound has a class of a component's block | `.footer-links a`, `.footer-links > *` |
| It matches no `[class]` by presence, prefix or substring | `[class]`, `[class^="x"]`, `[class*="x"]` |
| A design file loads only `.scss` files of its own folder and `sass:` modules | `@use "@/ui-kit/styles/focus-ring"`, `@use "../../x"`, a path that matches several files |
| Its CSS holds no at-rule but `@media`, `@supports`, `@container` and `@starting-style` (and, in `index.scss`, the top-level `@layer` blocks) | `@keyframes`, `@layer`, `@import`, `@scope`, `@property` |
| No `@media` on `prefers-color-scheme`: it follows the OS theme, not the storefront's dark mode (`html.dark`); dark rules go in `dark/<block>.scss`, dark tokens on `html.dark[data-design="<name>"]` | `@apply dark:underline`, `@media (prefers-color-scheme: dark) { … }` |
| No print-only `@media` (one whose every comma-separated query starts with `print` or `only print`, as the build reads it): print rules live in `vc.print` (a kit block's in `ui-kit/styles/print/`, an app block's in its component's own `@media print`), which wins in print over every design; `@media screen, print` stays allowed (the check misses `@media not screen`, which applies only in print) | `@media print { … }`, `@apply print:hidden`, `@media only print and (min-width: 1px)` |
| `index.scss` exists, holds no rules of its own, and loads every file that emits rules, each in its place ([Wiring](#wiring)); a file loaded out of its place is reported once, at its `meta.load-css` line | a missing `index.scss`, a rule written in it, a file it does not load, a dark file under the light prefix, a kit block file in `vc.design.app` |

Preset stylesheets (`client-app/ui-kit/presets/<name>.scss`, then `client-app/assets/presets/<name>.scss`), compiled the same way:

| Rule | Rejected |
| --- | --- |
| It sits next to its preset's `<name>.json`; in `assets/presets/` it may instead be named after a stock preset in `ui-kit/presets/`. A stock preset's names kit blocks only | `ghost.scss` without `ghost.json`, `_partial.scss`, `.footer-links` in `ui-kit/presets/paprika.scss` |
| Every rule is inside a top-level `@layer vc.preset { … }` block; no other at-rule but `@media`, `@supports`, `@container` and `@starting-style` | a rule outside the layer, `@layer vc.design { … }`, the layer inside `@media`, a bare `@layer vc.preset;`, `@keyframes` |
| No separate dark stylesheet: dark rules go in `<name>.scss` under `html.dark[data-preset="<name>"]` | `mercury.dark.scss` |
| No `@media` on `prefers-color-scheme`, which follows the OS theme: dark rules go under `html.dark[data-preset="<name>"]` | `@apply dark:text-primary`, `@media (prefers-color-scheme: dark) { … }` |
| No print-only `@media` (every comma-separated query starts with `print` or `only print`): print rules live in `vc.print` (a kit block's in `ui-kit/styles/print/`, an app block's in its component's own `@media print`); `@media screen, print` stays allowed (the check misses `@media not screen`, which applies only in print) | `@media print { … }`, `@apply print:text-primary` |
| Every selector is the preset's `html`, `html[data-preset="<name>"]` or `html.dark[data-preset="<name>"]`, alone or followed by a block: then it names `html`, `.dark`, `[data-preset]` and `[data-design]` nowhere else, and its last compound has a class of a component's block | `.vc-button`, `html[data-preset="red"]` and `html[data-preset="red"] .vc-button` in `mercury.scss`, `html[data-preset="mercury"]:hover`, `… .dark .vc-button`, `… .vc-button svg` |
| On the preset's `html` alone, only public `--vc-*` tokens | `color: var(--color-primary-500)`, `--color-primary-500: …` on `html[data-preset="mercury"]` |
| Colours only, by the value rule above: a colour property (`border-color`) or a colour token; a shorthand (`border`, `outline`, `background`, `box-shadow`) and a shadow token set geometry too, so a preset sets none; set the shorthand's colour longhand instead (`border-color` for `border`; a shadow or filter has none) | `margin: 0`, `--vc-button-radius: 0`, `--vc-widget-shadow: …`, `border: 2px dashed var(--color-neutral-300)`, `color: #fff` |
| No private variable | `--bg-color: var(--color-primary-500)` |

The selector and colour rules live in `client-app/core/utilities/design/rules.ts`, which the preview's theme
compiler shares ([Site Builder themes](#site-builder-themes)).

`check:designs` knows only host components' blocks, in designs and presets alike. A removed, renamed or
remote block fails as a block file's name, and when a selector's last compound is left with no class of a
host block; next to or above such a class it passes.

Vue transition classes (`*-enter-from`, `*-enter-active`, `*-enter-to`, the same for `leave`, and
`*-move`) and state classes (`is-*`, `has-*`) are not blocks, so a block file may use them on its own
elements: `.mobile-menu.is-visible` in `mobile-menu.scss`.

`scripts/check-css-layers.ts` (built CSS in `dist/`): every layer has a name, declared in
`_layers.scss`; at least one stylesheet that `index.html` links declares layers, and the first one
that does starts with `theme`, places every declared layer, and its names follow the declared order
per parent. The tests are in `scripts/check-css-layers.test.ts`.

`scripts/check-css-important.ts` fails on any `!important` and any Tailwind important modifier
(`!mt-4`, `lg:!hidden`, `data-[state=open]:!block`) in `client-app/` and `index.html`, and names the
file and line. It reads style declarations and at-rules (`@apply` included), inline `<style>`, static
attribute values, Vue bindings and interpolations, string literals in scripts (markup in a string,
such as a story's template, is read as a template) and `style.setProperty(…, "important")`. It skips
Markdown, locale files, text between tags, comments between style rules and declarations, comments in
templates and scripts, code negation (`v-if="!open"`) and the Sass flags `!default`, `!global` and
`!optional`.

What it reads, it reads whole, comments included: a comment inside a declaration or an at-rule's
prelude (`color: /* !important */ red`, `@media /* !important */ screen`) fails it, and so does a
static attribute value such as `title="!open"` or a comment in `style="…"`. In a string,
`!important` counts only where a CSS value can end: before `;`, `}`, a quote or an escape, or at the
end of the string. So `"red !important"` fails it, and so does prose with `!important` in such a
place (`"avoid !important; use a layer"`, a sentence that ends on it or quotes it); other prose that
names it passes. Markup in a string whose `<style>` does not parse is read as a plain string, its text
and comments included. A file it cannot parse fails the check too and is listed apart. The pre-commit
hook runs it on the staged files only. Its patterns live in `scripts/important-patterns.mjs`, shared
with the agents' edit hook (`.claude/hooks/guard-styles.mjs`). The tests are in
`scripts/check-css-important.test.ts`.

**In a fork**, put an override in `_custom.scss`: it is unlayered, so a plain declaration there
beats every layered rule but a layered `!important` (swiper's and nouislider's,
[Unlayered, on purpose](#unlayered-on-purpose)), and the check skips the file. A fork that keeps
`!important` elsewhere on purpose adds that file to `IGNORE` in `scripts/check-css-important.ts`.

All three run in CI (`.github/workflows/theme-ci.yml`). `yarn lint` does not parse SCSS.

---

## Files that moved

A fork that edited one of these merges its change into the new place, in the new layer:

| Before | Now |
| --- | --- |
| `_dark.scss` | `ui-kit/styles/_dark-kit.scss` (`html.dark` rules, kit dark files; `vc.kit`) and `_dark-app.scss` (`dark/{shared,pages,modules}/**`; `vc.app`) |
| `@import … layer(nouislider)` in `nouislider.layer.css` | `layer(vc.vendor)` |
| `@use "swiper/css…"` in `vendors/_swiper.scss` | `@import "swiper/css…" layer(vc.vendor);` |
| `assets/styles/vendors/_swiper-base.scss`, `vendors/_swiper.scss` (`--swiper-theme-color`), `storybook-styles/swiper.scss` | `ui-kit/styles/_swiper.scss` (`vc.vendor`), loaded by `ui-kit/styles/index.scss`; `vendors.scss` keeps Builder.io only |
| `.storybook/preview.ts` importing `_ui-kit-tokens.scss` and `_dark.scss` | one import of `storybook-styles/main.scss` |
| `assets/presets/*.json`, `paprika.scss`, the `presets` / `darkPresets` lists in `assets/presets/index.ts` | `ui-kit/presets/` (`presets`, `darkPresets`, `presetStyles`); `assets/presets/index.ts` adds the theme's own presets to them |
| `assets/styles/_ui-kit-tokens.scss` | `ui-kit/styles/_ui-kit-tokens.scss` (`theme`) |
| `assets/styles/_dark-kit.scss`, `assets/styles/dark/{atoms,molecules,organisms}/**` | `ui-kit/styles/_dark-kit.scss`, `ui-kit/styles/dark/**` (`vc.kit`); `dark/shared/**` stays |
| the kit files of `assets/styles/_print.scss`, `assets/styles/print/**` | `ui-kit/styles/_print-kit.scss`, `ui-kit/styles/print/**` (`vc.print`); `_print.scss` keeps the `html`, `body` and `#app` rules |
| `ui-kit/styles/designs/soft/` (2.64.0–2.65.0) | back in `designs/soft/`: its blocks and dark files in `blocks/vc-*.scss` and `dark/vc-*.scss`, loaded by `designs/soft/index.scss` in `@layer vc.design.kit`; its `_tokens.scss` merged into `designs/soft/_tokens.scss`. ui-kit holds no design |
| `:root { --vc-radius: 0.5rem }` in `main.scss` | `ui-kit/styles/_ui-kit-tokens.scss` (`theme`) |
| `#popover-host` in `App.vue` (the element and its `vc.app` rule) | the `uiKit` plugin adds the element to `body`; its rule is in `ui-kit/styles/_popover-host.scss` (`vc.kit`). Drop your `App.vue` copy |
| `main.scss` loading `_fallback-palette`, `_ui-kit-tokens`, `_popover-host`, `_dark-kit` and `_print-kit` one by one | one `@include meta.load-css("@/ui-kit/styles")` (`ui-kit/styles/index.scss` puts each in its layer). Do the same in your entry stylesheets |
| a fork's rule in `@layer vc.design` | `@layer vc.design.kit` for a kit block, `@layer vc.design.app` for an app block; plain `vc.design` now beats both |

Every entry stylesheet now starts with `@use "layers"`.
