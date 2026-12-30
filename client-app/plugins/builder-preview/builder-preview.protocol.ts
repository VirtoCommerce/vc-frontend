import { v4 as uuidv4 } from "uuid";
import { isRecord, isStringRecord, Logger } from "@/core/utilities";
import type { PageBuilderSchemaType } from "./models/PageBuilderSchemaType";
import type { IThemeDraft, IThemePageDocument, IThemeStyles, ThemePageType } from "@/core/theme-snapshot";
import type { IThemeConfig } from "@/core/types";
import type { CONTENT_FILE_OBJECT_TYPE, PAGES_OBJECT_TYPE } from "@/shared/common/constants/slug-object-types";
import type { IPageContent, IPageTemplate } from "@/shared/static-content/types";

type NullableBuilderMessageFieldsType = {
  sectionId: string | null;
  userId: string | null;
};

type PreviewModelType = Partial<IPageContent> & Pick<IPageContent, "type">;

export type TransferDataType = {
  template?: IPageTemplate;
  model?: PreviewModelType;
  templateKey?: string;
  source: "builder";
  type: string;
  url?: string;
  settings?: IThemeConfig;
  token?: { access_token?: string } | null;
  /** On `auth`: a one-time code the storefront exchanges at its own `/connect/token` instead of taking `token`. */
  code?: string;
  cultureName?: string;
  sharedComponentBoundaries?: unknown;
  /** The preview protocol the designer speaks, on `connect`; the Angular designer sends none. */
  protocol?: number;
} & Partial<NullableBuilderMessageFieldsType>;

const PREVIEW_UPDATE_TYPES = new Set(["changed", "update", "remove", "add", "reload", "page", "swap", "preview"]);

export interface IRenderMessage {
  type: "render";
  document: IThemePageDocument;
  templateKey?: string;
  url?: string;
  page?: { permalink: string; objectType: typeof PAGES_OBJECT_TYPE | typeof CONTENT_FILE_OBJECT_TYPE };
  cultureName: string;
  selection?: { sectionId: string; blockId?: string; scroll: boolean };
  model?: PreviewModelType;
  sectionLabels?: Record<string, string>;
  sharedComponentBoundaries?: unknown;
}

export type PreviewV2MessageType =
  | IRenderMessage
  | { type: "draft"; theme: IThemeDraft }
  | { type: "inspector"; enabled: boolean }
  | { type: "colorScheme"; scheme: "light" | "dark" }
  | { type: "themeSources"; theme: string; files: Record<string, string> }
  | GalleryMessageType;

/** A design's look for the design gallery's scene: its palette, the dark one, its `styles.json` and `design.json` fonts. */
export interface ISceneLookMessage {
  type: "sceneLook";
  id: string;
  /** The palette must be complete: the scene has no other one under it. */
  preset: Record<string, string>;
  darkPreset?: Record<string, string>;
  styles?: IThemeStyles;
  /** An own design's font stylesheets, Google's only: the answer's CSS then holds these fonts too. */
  fonts?: string[];
}

export type GalleryMessageType = { type: "sceneKit" } | ISceneLookMessage | { type: "presets" };

/** A rule a theme's compiled CSS breaks, at the source file and line (`0` when unknown). */
export interface IThemeViolation {
  file: string;
  line: number;
  rule: string;
  message: string;
}

/**
 * Sent after the newest `themeSources` (a build that a newer one overtakes sends nothing): the theme's CSS. It
 * is empty with `error` set when the build failed, and without `error` when `theme` is no theme's name, its
 * `index.scss` is missing, or the theme writes no CSS.
 */
export interface IThemeBuiltData {
  theme: string;
  css: string;
  sourcesHash: string;
  builtWith: string;
  /** What Site Builder refuses the theme for, except the values in `styles.json`, which only the server checks. */
  violations: IThemeViolation[];
  /** The bundled designs' style rules the CSS breaks (`style/…`): Site Builder takes the theme anyway. */
  hints: IThemeViolation[];
  error?: string;
}

/**
 * The answer to `sceneKit`: a small scene of the storefront's own components and the stylesheets it needs, for the
 * design gallery to show in a sandboxed frame. Every `url()` is absolute.
 */
export interface ISceneKitData {
  builtWith: string;
  /** The scene's markup: one root element, without scripts or event attributes. */
  html: string;
  /** The storefront's stylesheets, without the theme's and the designs' own; the font files the scene needs are in it. */
  css: string;
  /** Stylesheets the frame must link: other origins' ones, and Google font stylesheets that could not be read. */
  cssHrefs?: string[];
  /** A bundled design's CSS, under `html[data-design="<name>"]`; the classic design has only its fonts, if any. */
  designs: Record<string, string>;
  /** A bundled design's font stylesheets that could not be put in its CSS, for the frame to link. */
  designFonts: Record<string, string[]>;
}

/** The answer to `sceneLook`: what the storefront writes for the look, as stylesheet text, its fonts included. */
export interface ISceneLookData {
  id: string;
  css: string;
}

/** A preset the storefront bundles: its palette and its dark one. */
export interface IPresetData {
  name: string;
  light: Record<string, string>;
  dark?: Record<string, string>;
}

/** The answer to `presets`: every preset the storefront bundles, in its order. */
export interface IPresetsData {
  presets: IPresetData[];
  /** The preset the store's palette goes over; an own design's goes over the `default` one. */
  active?: string;
}

/** Sent after every render and whenever the page's data changes the template choice. */
export interface IResolvedData {
  url: string;
  pageType: ThemePageType;
  template: string;
  /** `null` when no rule chose it: an open template, the page's own, the page type's or a built-in one. */
  ruleId: string | null;
  /** What the rules pick for the page, whichever template is open in `template`. */
  rules: { template: string; ruleId: string | null };
  /** Theme fields white-labeling sets for this visitor: the theme's values for them have no effect. */
  overriddenByWhiteLabeling: string[];
}

const GALLERY_TYPES = new Set<string>(["sceneKit", "sceneLook", "presets"] satisfies GalleryMessageType["type"][]);

const PREVIEW_V2_TYPES = new Set(["render", "draft", "inspector", "colorScheme", "themeSources", ...GALLERY_TYPES]);

export function isPreviewV2Type(type: string): boolean {
  return PREVIEW_V2_TYPES.has(type);
}

export function isGalleryMessage(message: { type: string }): message is GalleryMessageType {
  return GALLERY_TYPES.has(message.type);
}

export function isPreviewV2Message(value: unknown): value is PreviewV2MessageType & { source: "builder" } {
  if (!isRecord(value) || value.source !== "builder" || !PREVIEW_V2_TYPES.has(value.type as string)) {
    return false;
  }

  switch (value.type) {
    case "render":
      return (
        isPageTemplate(value.document) &&
        typeof value.cultureName === "string" &&
        isOptionalString(value.templateKey) &&
        (value.url === undefined || (typeof value.url === "string" && value.url.startsWith("/"))) &&
        (value.page === undefined || (isRecord(value.page) && typeof value.page.permalink === "string")) &&
        (value.selection === undefined || (isRecord(value.selection) && isNonEmptyString(value.selection.sectionId))) &&
        (value.model === undefined || isPreviewModel(value.model)) &&
        (value.sectionLabels === undefined || isRecord(value.sectionLabels))
      );
    case "draft":
      return isRecord(value.theme);
    case "inspector":
      return typeof value.enabled === "boolean";
    case "themeSources":
      return typeof value.theme === "string" && isStringRecord(value.files);
    case "sceneKit":
    case "presets":
      return true;
    case "sceneLook":
      return (
        isNonEmptyString(value.id) &&
        isStringRecord(value.preset) &&
        (value.darkPreset === undefined || isStringRecord(value.darkPreset)) &&
        (value.styles === undefined || isRecord(value.styles)) &&
        (value.fonts === undefined ||
          (Array.isArray(value.fonts) && value.fonts.every((href) => typeof href === "string")))
      );
    default:
      return value.scheme === "light" || value.scheme === "dark";
  }
}

export function isBuilderMessage(value: unknown): value is TransferDataType {
  if (!isRecord(value) || value.source !== "builder" || typeof value.type !== "string") {
    return false;
  }

  if (PREVIEW_UPDATE_TYPES.has(value.type)) {
    return (
      isPageTemplate(value.template) &&
      (value.model === undefined || isPreviewModel(value.model)) &&
      isOptionalString(value.templateKey) &&
      isOptionalString(value.cultureName) &&
      isOptionalSelection(value.sectionId) &&
      (value.sharedComponentBoundaries === undefined || Array.isArray(value.sharedComponentBoundaries))
    );
  }

  switch (value.type) {
    case "connect":
      return true;
    case "hover":
      return value.sectionId === null || isNonEmptyString(value.sectionId);
    case "select":
      return isNonEmptyString(value.sectionId);
    case "navigate":
      return typeof value.url === "string";
    case "settings":
      return isRecord(value.settings);
    case "auth":
      if (value.code !== undefined) {
        return isNonEmptyString(value.code) && isNonEmptyString(value.userId);
      }
      return isAuthToken(value.token) && (value.userId === null || isOptionalString(value.userId));
    default:
      return false;
  }
}

export function addBuilderMessageListener(
  targetWindow: Window,
  builderOrigin: string,
  parentWindow: Window,
  onMessage: (message: TransferDataType | PreviewV2MessageType) => void,
): () => void {
  const listener = (event: MessageEvent<unknown>) => {
    if (event.origin !== builderOrigin || event.source !== parentWindow) {
      // Not addressed to us. Foreign frames post to this window routinely, so stay quiet here.
      return;
    }

    if (!isBuilderMessage(event.data) && !isPreviewV2Message(event.data)) {
      // The designer is the only sender that reaches this point, so a rejected payload means the two
      // sides disagree about the protocol. Without this line "the preview does not update" leaves no trace.
      Logger.warn("[builder-preview] Rejected a designer message that does not match the preview protocol", {
        type: isRecord(event.data) ? event.data.type : typeof event.data,
      });
      return;
    }

    onMessage(event.data);
  };

  targetWindow.addEventListener("message", listener);
  return () => targetWindow.removeEventListener("message", listener);
}

export function createPreviewLoadedNotifier(targetWindow: Window, targetOrigin: string) {
  let data: PageBuilderSchemaType | Record<string, unknown> | undefined;

  const announce = () => {
    if (data) {
      targetWindow.postMessage({ source: "preview", type: "loaded", data }, targetOrigin);
    }
  };

  return {
    announce,
    setData(value: PageBuilderSchemaType | Record<string, unknown>) {
      data = value;
      announce();
    },
  };
}

/** A model the designer offers has no id yet: only the preview copy gets one, for rendering and anchors. */
export function withPreviewId(model: PreviewModelType): PreviewModelType & { id: string } {
  return { ...model, id: model.id ?? `__preview__${uuidv4()}` };
}

function isPageTemplate(value: unknown): value is IPageTemplate {
  return (
    isRecord(value) && isRecord(value.settings) && Array.isArray(value.content) && value.content.every(isPageContent)
  );
}

function isPageContent(value: unknown): value is IPageContent {
  return isRecord(value) && isNonEmptyString(value.id) && isNonEmptyString(value.type);
}

function isPreviewModel(value: unknown): value is PreviewModelType {
  return isRecord(value) && isNonEmptyString(value.type) && (value.id === undefined || isNonEmptyString(value.id));
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isOptionalSelection(value: unknown): boolean {
  return value === undefined || value === "" || isNonEmptyString(value);
}

function isNonEmptyString(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }

  return String(value).trim().length > 0;
}

function isAuthToken(value: unknown): boolean {
  return (
    value === null || (isRecord(value) && (value.access_token === undefined || typeof value.access_token === "string"))
  );
}
