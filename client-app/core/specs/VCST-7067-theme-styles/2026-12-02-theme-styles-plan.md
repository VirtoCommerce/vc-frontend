# Theme Styles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An agent sets a store's fonts, corner radius and shadow as a theme part, and the storefront shows them after publication.

**Architecture:** `config/styles.json` becomes a theme part like `palette.json`. The storefront announces the tokens it accepts; the module checks and publishes them in the snapshot; the storefront writes them to its own `<style>` and loads the fonts.

**Tech Stack:** .NET 10, xUnit v3 (vc-module-site-builder); Vue 3, TypeScript, vitest (vc-frontend).

**Spec:** [2026-12-02-theme-styles-design.md](2026-12-02-theme-styles-design.md)

## Global Constraints

- Module worktree: `~/vc/worktrees/sb-VCST-7067-styles`, branch `feat/VCST-7067-theme-styles`, from `fix/VCST-7067-agent-template-start` (PR 12). Storefront worktree: `.claude/worktrees/VCST-7067`, branch `feat/VCST-7067-theme-styles`, from `origin/dev`.
- Token list, types, limits and the `styles.json` shape are exactly those of the spec.
- A family name matches `^[A-Za-z0-9][A-Za-z0-9 ]{0,63}$`. At most 4 fonts and 8 files per font.
- No request from the server to another host. No free CSS and no stylesheet address in the theme.
- The designer gets no new fields.
- Storefront checks run with `TRUST_STORES=none` and a `timeout`; module builds use `~/.dotnet`.

## Review Focus

- `styles.json` holds `null`, an array or text: the snapshot has no `styles` and the publication reports the file (Task 2).
- A font token names a family that was removed from `fonts`: the publication is refused (Task 2).
- The snapshot comes from an older module without `styles`: the storefront shows its own fonts (Task 4).
- A snapshot changes after boot: old tokens and font links are removed, not added to (Task 4).
- The storefront catalog has no `styleTokens`: `edit_theme_draft` refuses with the reason and saves nothing (Task 3).

---

### Task 1 (vc-frontend): announce the tokens

**Files:** Create `client-app/core/theme-snapshot/style-tokens.ts`; modify `client-app/plugins/builder-preview/preview-v2.ts`, `client-app/core/theme-snapshot/types.ts`, `client-app/core/theme-snapshot/index.ts`; test `client-app/plugins/builder-preview/preview-v2.test.ts`.

**Interfaces — Produces:** `STYLE_TOKENS: Readonly<Record<string, StyleTokenType>>`, `type StyleTokenType = "font" | "weight" | "text-transform" | "letter-spacing" | "length"`, `IThemeStyles { fonts?: IThemeFont[]; tokens?: Record<string, string>; shadow?: "none" | "strong" }`, `IThemeFont` (a union on `source`); the catalog field `styleTokens`.

- [ ] Test: `buildPreviewCatalog(schemas, kit).styleTokens` equals `STYLE_TOKENS`, and its keys are the nine of the spec.
- [ ] Run `TRUST_STORES=none timeout 300 yarn test:unit run --dir client-app preview-v2`: fails.
- [ ] Add the constant, the types (`styles?: IThemeStyles` on the snapshot, `styles?: IThemeStyles | null` on the draft) and the catalog field.
- [ ] Run again: passes. Commit `feat(VCST-7067): announce the theme's style tokens`.

### Task 2 (module): the part, its checks and the snapshot

**Files:** Create `src/VirtoCommerce.SiteBuilder.Data/Theme/ThemeStyles.cs`, `tests/VirtoCommerce.SiteBuilder.Tests/ThemeStylesTests.cs`; modify `ThemeStorage.cs` (`StylesFile = "config/styles.json"`, `PartFiles`), `ThemeSource.cs` (`JToken Styles`), `ThemePublisher.cs` (`GetPartSetter`, `GuardThemeSource`, the validation of `ValidateThemeSource`), `ThemeSnapshotBuilder.cs`, `ThemeSnapshotContent.cs` (`JObject Styles`, null left out, cloned), `docs/contracts/theme-snapshot.md`; tests `ThemeSnapshotBuilderTests.cs`, `ThemeOperationServiceTests.cs`.

**Interfaces — Produces:** `static IList<string> ThemeStyles.Validate(JToken styles, JObject catalog, Func<string, bool> isAssetUrl)`, `static JObject ThemeStyles.Read(JToken styles)` (null when there is nothing to publish), `const string ThemeStyles.TokensKey = "styleTokens"`.

- [ ] Tests for `Validate`, one per rule: an unknown token; `vc_radius` of `65px`, `5rem`, `-1px` and `4px;color:red` refused, `0`, `4px` and `0.5rem` accepted; weight `450` refused; letter spacing `0.3em` refused; a font token without its font; a family `Robo"to` refused; a file outside the asset library; a fifth font; `shadow: "huge"`; not an object. Each error starts with `config/styles.json:`.
- [ ] Tests: the snapshot carries `styles`, has none for `{}`, and a publication with an invalid draft is refused.
- [ ] Run the tests: they fail. Implement. Run the whole suite: passes.
- [ ] Commit `feat(VCST-7067): fonts, radius and shadow as a part of the theme`.

### Task 3 (module): `edit_theme_draft` part `styles`

**Files:** Modify `src/VirtoCommerce.SiteBuilder.MCP/Tools/ThemeDraftTools.cs`, `Services/SiteThemeStates.cs`, `README.md` ("AI agents (MCP)"); test `Mcp/ThemeDraftToolsTests.cs`.

**Interfaces — Consumes:** `ThemeStyles.Validate`, `ThemeStyles.TokensKey`. **Produces:** arguments `fonts` (replaces the list), `style_tokens` (null removes a token), `shadow` (`""` removes it).

- [ ] Tests: a dry run changes no file and returns the changes; a save writes `config/styles.json-draft` only; an invalid value is refused with the rule's text and nothing is saved; an old `version_token` is refused; `fonts` with part `palette` is refused; a catalog without `styleTokens` is refused with a message that names the storefront; a call with the part and `dryRun` only returns the values.
- [ ] Run: they fail. Implement. Add `("styles", ThemeStorage.StylesFile)` to the overview's parts and describe the part and its limits in the README. Run the whole suite: passes.
- [ ] Commit `feat(VCST-7067): edit_theme_draft sets the fonts, radius and shadow`.

### Task 4 (vc-frontend): show the styles

**Files:** Create `client-app/core/theme-snapshot/styles.ts` and `styles.test.ts`; modify `useThemeSnapshot.ts`, `types.ts`, `index.ts`, `client-app/app-runner.ts`.

**Interfaces — Consumes:** `STYLE_TOKENS`, `IThemeStyles`, `assetsBaseUrl`. **Produces:** `setupThemeStyles(): void`, `getGoogleFontsUrl(font): string`.

- [ ] Tests: each token becomes its `--vc-*` variable on `:root`; a font token becomes `"Roboto", sans-serif`; a token that is not in `STYLE_TOKENS` is ignored; the Google address has the family, sorted weights and `display=swap`; a font file outside `assetsBaseUrl` is not loaded; `shadow: "none"` sets every `--vc-shadow-<key>-<n>` of the README's token table to `0 0 #0000`, `strong` to the classic value with twice the opacity; a new snapshot replaces tokens and links; no `styles` leaves no style element; a draft's `null` removes the published styles.
- [ ] Run: they fail. Implement with `<style id="vc-theme-styles">`, `link[data-theme-fonts]` for Google and `FontFace` for files. Call `setupThemeStyles()` next to `setupThemePalette` in `app-runner.ts`, under the same condition.
- [ ] Run the folder's tests, `yarn validate:types`, ESLint and prettier on the changed files: pass. Commit `feat(VCST-7067): show the theme's fonts, radius and shadow`.

### Task 5 (module): the designer's preview shows the draft

**Files:** Modify `vue/src/modules/designer/history.ts` (`styles` part and label), `themeLook.ts`, `useThemeLook.ts`, `previewMessages.ts`, and the 15 locales (one label, "Fonts and styles"); tests `designerThemeLook.test.ts`, `designerHistory.test.ts`.

- [ ] Tests: the loaded `styles.json` draft is in the preview's draft message; a missing file gives `styles: null`; the designer never lists `styles.json` among the files it saves.
- [ ] Run `yarn test`: fails. Implement. Run `yarn test` and `yarn type-check`: pass.
- [ ] Commit `feat(VCST-7067): the preview shows the draft of the theme's styles`.

### Task 6: check on the `sbmcp` stand

- [ ] Deploy both builds. As `dana.designer`, set Roboto, 4px and no shadow on the store `caplugs`: dry run, draft, publish. Approve as `maria.approver`.
- [ ] On the storefront check the computed font family, radius and shadow, and that Roboto is loaded. Repeat with a `.woff2` file from the assets.
- [ ] Open the designer before the publication and see the draft in the preview.
- [ ] Update `demo/7067-report.md`. Open two draft PRs only after the owner's go-ahead.
