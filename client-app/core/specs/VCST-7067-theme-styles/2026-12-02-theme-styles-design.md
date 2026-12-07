# Theme part `styles`: fonts, corner radius and shadow

Ticket: VCST-7067, scope item 3, acceptance criteria 4, 8, 9, 11 and 12. Repositories: vc-module-site-builder and vc-frontend.

## Intent

An agent restyles a storefront to a brand through `edit_theme_draft`. Colours and logos are covered; fonts and the shape of blocks are not. Page and block backgrounds are palette tokens already (`color_body_bg`, `color_additional_50`) and are not repeated here.

## Approaches

| Approach                                              | Trade-off                                                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **A. A theme part with a closed token list (chosen)** | A new theme file and storefront support. The server can check every value.                        |
| B. Tokens inside the palette                          | Less code, but a white-labeling preset replaces the whole palette, so the fonts would go with it. |
| C. Pick a bundled design (`classic`, `soft`)          | Designs are built into the storefront, so a brand's own font or shape is out of reach.            |

Free CSS is not offered: it cannot be checked before publication. Custom sections refuse `@font-face` and `@import` for the same reason.

## Fonts: two sources

|                          | Google Fonts                                                 | A file in the store's assets                              |
| ------------------------ | ------------------------------------------------------------ | --------------------------------------------------------- |
| An agent can do it alone | Yes: a name and weights                                      | Yes: it uploads the file with the MCP tool `upload_asset` |
| Brand or paid fonts      | No                                                           | Yes, when the licence allows web use                      |
| Privacy                  | The visitor's browser asks Google, which sees the IP address | No third party                                            |
| Other risks              | Blocked in some networks                                     | A CDN must answer with `Access-Control-Allow-Origin`      |

Google Fonts adds no new third party by default: `index.html` loads Lato from it, and the `soft` design loads Inter and Geologica. A store that must not call Google uses files, and has to remove the Lato link in its own storefront.

The theme stores a family name and weights, never a stylesheet address: the storefront builds the `fonts.googleapis.com/css2` address itself, so a theme cannot load CSS from another host. The server sends no request to Google (VCST-6920: the platform downloads nothing from an address), so it cannot tell that a family does not exist. The storefront then shows the fallback font, and the preview shows it before publication.

## File and snapshot

`config/styles.json`; the snapshot has the same object as `styles`, left out when the file is missing or empty.

```json
{
  "fonts": [
    { "source": "google", "family": "Roboto", "weights": [400, 700], "italic": false },
    { "source": "file", "family": "Acme Sans", "files": [{ "url": "https://…/acme.woff2", "weight": 400, "style": "normal" }] }
  ],
  "tokens": { "vc_base_font_family": "Roboto", "vc_radius": "4px" },
  "shadow": "none"
}
```

The tokens are in `client-app/core/theme-snapshot/style-tokens.ts`; a test checks each against the token table of `client-app/assets/styles/README.md`. Each has a type and a level.

| Level                                    | Tokens                                                                                                                                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `basic`: what a person would set by hand | text and heading font, heading weight and letter case, the radius of controls, button, input and product card, button letter case, content width, side space and gap, the canvas around the page                                 |
| `advanced`: mostly for agents            | the radius of every other component, the radius scale, heading style and letter spacing, `VcTypography`, widget title and tab tokens, header and footer offsets, the scales of font size, line height, weight and letter spacing |

| Type             | Value                                                         |
| ---------------- | ------------------------------------------------------------- |
| `font`           | a family of `fonts`                                           |
| `weight`         | 100 to 900, by 100                                            |
| `font-style`     | normal, italic                                                |
| `text-transform` | none, uppercase, lowercase, capitalize                        |
| `letter-spacing` | 0, or -0.2em to 0.2em                                         |
| `length`         | 0 to 64px, or 0 to 4rem                                       |
| `size`           | 8px to 160px, or 0.5rem to 10rem                              |
| `width`          | 640px to 2560px, or 40rem to 160rem                           |
| `color`          | a token of the palette, so the dark theme keeps its own color |

Left out: tokens the storefront's components set themselves (product price, title and property font sizes, the page's minimum height) and the raw shadow tokens (`shadow` covers them).

`shadow` is `none` or `strong`; without it the storefront's own shadows show.

## Behaviour

- The storefront announces `styleTokens` (token to type and level) in its schema catalog, as it does `paletteTokens`. Without it, the tool refuses an edit and says the storefront does not support styles.
- A publication of a styles draft refuses a token the catalog lacks (only the shape is checked when the catalog has no `styleTokens`), a value of the wrong type, a font token whose family is not in `fonts`, and a file address outside the asset library (`CustomSectionUrlPolicy.IsAssetUrl`).
- The storefront writes the tokens with `setProperty` to its own unlayered `<style>`, as the palette. A design's tokens are in `@layer theme`, so the theme's value of a token wins over a design's. A component radius that a design such as `soft` sets itself stays; `shadow` also covers the design's own widget shadow. White-labeling does not touch them.
- `edit_theme_draft` gets the part `styles`: draft, dry run, version token and publication with a second person's approval, as the palette.
- Reading the part (`dryRun` and nothing else) returns `style_token_types`: every token with its type and level.
- The designer's Theme tab has a section for the fonts, the `basic` tokens and the shadow, and says that an AI agent can change more. It keeps the `advanced` values an agent set. AC 12 says nothing changes in the designer; this section is an addition to it.

## Limits

- Tested on the stand and left out: `--vc-product-price-font-size` and `--vc-product-title-font-size` (the card and the listing set them themselves). `--vc-frame-bg-color` paints only the canvas around the page; a grey page is the palette's `color_body_bg`. The badge and dialog radii were not on the pages tested.
- The heading weight, letter case and letter spacing reach bare headings and widget titles. `VcTypography` reads only the spacing, on h4 to h6. The fix is in ui-kit and waits for a decision.
- A theme's side space and gap apply at every screen width; a design's responsive steps give way to them.
- Not checked: CORS of an asset library on another domain, and a store with its own file extension white list. `.woff2` is not in the platform's default black list.
- A production Content-Security-Policy with its own `font-src` or `style-src` must allow Google Fonts, and its `font-src` an asset library on another origin. The repository sets only `frame-ancestors`, and only for the dev server.

## Precedents

- `config/palette.json` (vc-module-site-builder): draft, dry run, checks at publication, tokens announced by the storefront.
- `CustomSectionUrlPolicy` (vc-module-site-builder): addresses only from the asset library.
- `writeThemeVariables` and `loadDesignFonts` (vc-frontend): values set one by one, font stylesheet links.
- No precedent in the platform for a theme that names a Google font: it follows the storefront's own designs.
