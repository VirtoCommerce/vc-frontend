import { createVNode, render } from "vue";
import { darkPresets, presets } from "@/assets/presets";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { addThemeVariables } from "@/core/plugins/config.plugin";
import { addStyleVariables, getThemeFontsCss, useThemeSnapshot } from "@/core/theme-snapshot";
import { Logger } from "@/core/utilities";
import { byDesignName, CLASSIC_DESIGN, DESIGN_NAMES, getDesignFonts } from "@/core/utilities/design";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import { toAssetUrl } from "@/shared/static-content/custom-sections/urls";
import DesignScene from "./components/design-scene.vue";
import type {
  IPresetData,
  IPresetsData,
  ISceneKitData,
  ISceneLookData,
  ISceneLookMessage,
} from "./builder-preview.protocol";
import type { IThemeConfigPreset } from "@/core/types";
import type { App } from "vue";

type GalleryMessageType = { type: "sceneKit" } | ISceneLookMessage | { type: "presets" };
type GalleryPostType = (type: GalleryMessageType["type"], data: ISceneKitData | ISceneLookData | IPresetsData) => void;

const LOG_SCOPE = "[builder-preview]";
/** The look of the theme and of the design shown here: the gallery gives each scene its own. */
const LOOK_STYLESHEETS = [
  "#vc-theme-variables",
  "#vc-theme-styles",
  "[data-theme-design]",
  "[data-theme-fonts]",
  "[data-design-fonts]",
].join(", ");
/** The stylesheet object model writes an attribute selector's value in double quotes, whatever the source had. */
const DESIGN_SCOPES = DESIGN_NAMES.map((name) => `[data-design="${name}"]`);
const ICON_WAIT_MS = 1000;
const ICON_POLL_MS = 16;
const CSS_URL_REGEX = /url\(\s*(?:"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|([^"'()\s]+))\s*\)/g;
/** A data URL and a reference into the same document need no address. */
const KEPT_URL_REGEX = /^(?:data:|#|$)/i;

/** A bundled design's CSS as text, which applies nothing here. Classic has none. */
const DESIGN_CSS = byDesignName(
  import.meta.glob<string>("@/designs/*/index.scss", { query: "?inline", import: "default" }),
);

/** Answers the design gallery's `sceneKit`, `sceneLook` and `presets`. Never rejects: what fails is not sent. */
export async function answerDesignGallery(app: App, message: GalleryMessageType, post: GalleryPostType): Promise<void> {
  try {
    switch (message.type) {
      case "sceneKit":
        post("sceneKit", await getSceneKit(app));
        break;
      case "sceneLook":
        post("sceneLook", { id: message.id, css: getLookCss(message) });
        break;
      case "presets":
        post("presets", getPresets());
        break;
    }
  } catch (error) {
    Logger.error(`${LOG_SCOPE} Failed to answer "${message.type}"`, error);
  }
}

async function getSceneKit(app: App): Promise<ISceneKitData> {
  const html = await getSceneMarkup(app);
  const { css, cssHrefs } = getStorefrontCss();
  const designNames = [CLASSIC_DESIGN, ...DESIGN_NAMES];

  return {
    builtWith: import.meta.env.APP_VERSION,
    html,
    css,
    ...(cssHrefs.length ? { cssHrefs } : {}),
    designs: await getDesignCss(),
    designFonts: Object.fromEntries(
      designNames.map((name) => [name, getDesignFonts(name).map((href) => toAbsoluteUrl(href, document.baseURI))]),
    ),
  };
}

/** Rendered with the app's plugins, so the prices take its currency, then taken apart again. */
async function getSceneMarkup(app: App): Promise<string> {
  const container = document.createElement("div");
  const vnode = createVNode(DesignScene);
  vnode.appContext = app._context;
  render(vnode, container);

  try {
    const root = container.firstElementChild;

    if (!root) {
      throw new Error("The scene rendered nothing");
    }

    await waitForIcons(root);

    return toStaticMarkup(root);
  } finally {
    render(null, container);
  }
}

/** An icon's SVG loads after the first render. One that never loads is left empty. */
async function waitForIcons(root: Element): Promise<void> {
  const deadline = Date.now() + ICON_WAIT_MS;
  const isLoading = () => [...root.querySelectorAll(".vc-icon")].some((icon) => !icon.firstElementChild);

  while (isLoading() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, ICON_POLL_MS));
  }
}

function toStaticMarkup(root: Element): string {
  const copy = root.cloneNode(true) as Element;
  const comments = document.createTreeWalker(copy, NodeFilter.SHOW_COMMENT);
  const removed: Node[] = [];

  while (comments.nextNode()) {
    removed.push(comments.currentNode);
  }

  removed.forEach((node) => node.parentNode?.removeChild(node));
  copy.querySelectorAll("script").forEach((script) => script.remove());

  for (const element of [copy, ...copy.querySelectorAll("*")]) {
    [...element.attributes]
      .filter(({ name }) => name.toLowerCase().startsWith("on"))
      .forEach(({ name }) => element.removeAttribute(name));
    toAbsoluteAttribute(element, "src", (value) => toAbsoluteUrl(value, document.baseURI));
    toAbsoluteAttribute(element, "srcset", toAbsoluteSrcset);
    toAbsoluteAttribute(element, "style", (value) => toAbsoluteCssUrls(value, document.baseURI));
  }

  copy.querySelectorAll("a[href], area[href]").forEach((link) => link.setAttribute("href", "#"));

  return copy.outerHTML;
}

function toAbsoluteAttribute(element: Element, name: string, convert: (value: string) => string): void {
  const value = element.getAttribute(name);

  if (value) {
    element.setAttribute(name, convert(value));
  }
}

function toAbsoluteSrcset(value: string): string {
  return value
    .split(",")
    .map((candidate) => candidate.trim().split(/\s+/))
    .filter(([url]) => url)
    .map(([url, ...descriptors]) => [toAbsoluteUrl(url, document.baseURI), ...descriptors].join(" "))
    .join(", ");
}

function toAbsoluteUrl(url: string, base: string): string {
  try {
    return new URL(url, base).href;
  } catch {
    return url;
  }
}

/** The gallery's frame has no address of the storefront's to resolve a relative `url()` against. */
function toAbsoluteCssUrls(css: string, base: string): string {
  return css.replace(CSS_URL_REGEX, (match, doubleQuoted?: string, singleQuoted?: string, bare?: string) => {
    const url = doubleQuoted ?? singleQuoted ?? bare ?? "";

    return KEPT_URL_REGEX.test(url) || url.includes("\\") ? match : `url("${toAbsoluteUrl(url, base)}")`;
  });
}

/** Every stylesheet the storefront loads, but the look's and the bundled designs'. */
function getStorefrontCss(): { css: string; cssHrefs: string[] } {
  const parts: string[] = [];
  const cssHrefs: string[] = [];

  for (const sheet of document.styleSheets) {
    const owner = sheet.ownerNode;

    if (sheet.disabled || (owner instanceof Element && owner.matches(LOOK_STYLESHEETS))) {
      continue;
    }

    const rules = readRules(sheet);

    if (!rules) {
      if (sheet.href) {
        cssHrefs.push(toAbsoluteUrl(sheet.href, document.baseURI));
      }
    } else if (!isDesignSheet(rules)) {
      parts.push(wrap(toCss(rules, sheet.href ?? document.baseURI, cssHrefs), sheet.media.mediaText));
    }
  }

  return { css: parts.join("\n"), cssHrefs };
}

/** `undefined` for another origin's stylesheet, which the page may load but not read. */
function readRules(sheet: CSSStyleSheet): CSSRuleList | undefined {
  try {
    return sheet.cssRules;
  } catch {
    return undefined;
  }
}

/** A design's chunk has no mark on its tag in a build, so it is known by its rules: each under the design's name. */
function isDesignSheet(rules: CSSRuleList): boolean {
  const selectors = getSelectors(rules);

  return selectors.length > 0 && selectors.every((selector) => DESIGN_SCOPES.some((scope) => selector.includes(scope)));
}

function getSelectors(rules: CSSRuleList): string[] {
  return [...rules].flatMap((rule) => {
    if (rule instanceof CSSStyleRule) {
      return [rule.selectorText];
    }

    return rule instanceof CSSGroupingRule ? getSelectors(rule.cssRules) : [];
  });
}

/** An `@import` is valid at the top of a stylesheet only, so a readable one is written out in its place. */
function toCss(rules: CSSRuleList, base: string, cssHrefs: string[]): string {
  return [...rules]
    .map((rule) => {
      if (!(rule instanceof CSSImportRule)) {
        return toAbsoluteCssUrls(rule.cssText, base);
      }

      const imported = rule.styleSheet;
      const importedRules = imported ? readRules(imported) : undefined;

      if (!importedRules) {
        cssHrefs.push(toAbsoluteUrl(rule.href, base));
        return "";
      }

      const css = wrap(toCss(importedRules, imported?.href ?? base, cssHrefs), rule.media.mediaText);

      return rule.layerName === null ? css : `@layer ${rule.layerName} {\n${css}\n}`;
    })
    .join("\n");
}

function wrap(css: string, media: string): string {
  return media && media !== "all" ? `@media ${media} {\n${css}\n}` : css;
}

async function getDesignCss(): Promise<Record<string, string>> {
  const designs = await Promise.all(
    Object.entries(DESIGN_CSS).map(async ([name, load]): Promise<[string, string][]> => {
      try {
        return [[name, toAbsoluteCssUrls(await load(), document.baseURI)]];
      } catch (error) {
        ignoreChunkLoadFailure(error);
        Logger.warn(`${LOG_SCOPE} Failed to load the design "${name}" for the design gallery`, error);
        return [];
      }
    }),
  );

  return { [CLASSIC_DESIGN]: "", ...Object.fromEntries(designs.flat()) };
}

/** What the storefront writes for the look, never on this page: the preset's and the styles' variables, the fonts. */
function getLookCss({ preset, darkPreset, styles }: ISceneLookMessage): string {
  const sheet = new CSSStyleSheet();
  const assetsBaseUrl = useThemeSnapshot().theme.value?.assetsBaseUrl;

  addThemeVariables(
    sheet,
    preset as unknown as IThemeConfigPreset,
    darkPreset as unknown as IThemeConfigPreset | undefined,
  );

  if (styles) {
    addStyleVariables(sheet, styles);
  }

  const variables = [...sheet.cssRules].map((rule) => rule.cssText);
  // The fonts' `@import`s come first, where they are valid.
  const fonts = styles ? getThemeFontsCss(styles, (url) => toAssetUrl(url, assetsBaseUrl)) : "";

  return [fonts, ...variables].filter(Boolean).join("\n");
}

/** The store's palette is merged over `active`: white-labeling's preset, else the theme settings' current one. */
function getPresets(): IPresetsData {
  const list = Object.entries(presets).map(([name, light]): IPresetData => {
    const dark = Object.hasOwn(darkPresets, name) ? darkPresets[name] : undefined;

    return {
      name,
      light: light as unknown as Record<string, string>,
      ...(dark ? { dark: dark as unknown as Record<string, string> } : {}),
    };
  });

  return { presets: list, active: useThemeContext().themeContext.value.activePresetName };
}
