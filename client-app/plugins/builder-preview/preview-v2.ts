import { get } from "lodash-es";
import { nextTick, watch } from "vue";
import { darkPresets, presets } from "@/assets/presets";
import { useDarkMode } from "@/core/composables/useDarkMode";
import { useLanguages } from "@/core/composables/useLanguages";
import { useWhiteLabeling } from "@/core/composables/useWhiteLabeling";
import { globals } from "@/core/globals";
import {
  isThemeForLanguage,
  isTranslatableDictionary,
  PREVIEW_PROTOCOL,
  readThemeSnapshotResponse,
  requestThemeSnapshot,
  resolveTranslatableValues,
  STYLE_TOKENS,
  useThemeGroups,
  useThemeSnapshot,
} from "@/core/theme-snapshot";
import { DESIGNER_PREVIEW_PATH } from "@/core/theme-snapshot/query";
import { Logger } from "@/core/utilities";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import {
  BUILT_IN_TEMPLATES,
  getTemplateConditionDescriptors,
  getTemplatePageType,
  useStaticPage,
  useThemeTemplates,
} from "@/shared/static-content";
import { getThemeCatalog } from "@/shared/static-content/custom-sections/kit/theme-catalog";
import { withPreviewId } from "./builder-preview.protocol";
import { findEditableTexts, InlineTextEditor } from "./inline-text-editor";
import { SectionOverlay } from "./section-overlay";
import { installLeavingLinkGuard } from "./utils";
import type { IRenderMessage, IResolvedData, IThemeBuiltData } from "./builder-preview.protocol";
import type { IEditableText, IEndedEdit } from "./inline-text-editor";
import type { PageBuilderSchemaItemType, PageBuilderSchemaType } from "./models/PageBuilderSchemaType";
import type { SharedComponentOverlay } from "./shared-component-overlay";
import type { IThemeDraft, IThemeItem, IThemePageDocument, IThemeSchemaField } from "@/core/theme-snapshot";
import type { IThemeConfigPreset } from "@/core/types";
import type { ICustomSectionKitCatalog } from "@/shared/static-content/custom-sections/kit/catalog";
import type { Router } from "vue-router";

export const PREVIEW_CAPABILITIES = [
  "templates",
  "layouts",
  "groups",
  "inline-edit",
  "color-scheme",
  "inspector",
  "design-scene",
];

const LOG_SCOPE = "[builder-preview]";

type AnswerKindType = "render" | "draft";

interface ISchemaWithSettings {
  settings?: IThemeSchemaField[];
  includeShared?: string[];
}

interface ITemplateSchema {
  previewMessage?: { templateKey?: string };
}

/**
 * `kit`: the tags and behaviors custom section templates may use, so the agent and the server learn them. `theme`:
 * what a Site Builder theme folder is built against; a storefront without it gets no `themeSources`.
 */
export function buildPreviewCatalog(
  schemas: PageBuilderSchemaType,
  kit: ICustomSectionKitCatalog,
): Record<string, unknown> {
  const catalog = {
    ...schemas,
    templates: withBuiltInDocuments(schemas.templates),
    paletteTokens: { light: tokensOf(presets), dark: tokensOf(darkPresets) },
    styleTokens: STYLE_TOKENS,
    kit,
    theme: getThemeCatalog(),
  };

  return {
    ...catalog,
    hash: hashOf(JSON.stringify({ ...catalog, sections: withoutCustomSections(catalog.sections) })),
    protocol: PREVIEW_PROTOCOL,
    capabilities: PREVIEW_CAPABILITIES,
    conditions: getTemplateConditionDescriptors(),
    builtInTemplates: Object.keys(BUILT_IN_TEMPLATES),
  };
}

/**
 * The server takes the theme's custom types from the theme, not from the catalog, so they leave the hash alone: the
 * same storefront keeps one catalog whatever the types or the language they are shown in.
 */
function withoutCustomSections(sections: PageBuilderSchemaItemType): PageBuilderSchemaItemType {
  return Object.fromEntries(Object.entries(sections).filter(([, schema]) => !schema.custom));
}

/** A template without a theme file is the built-in one: the designer opens and copies it from `default`. */
function withBuiltInDocuments(templates: PageBuilderSchemaType["templates"] | undefined): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(templates ?? {}).map(([name, schema]) => {
      const key = (schema as ITemplateSchema).previewMessage?.templateKey;

      return key && Object.hasOwn(BUILT_IN_TEMPLATES, key)
        ? [name, { ...schema, default: BUILT_IN_TEMPLATES[key] }]
        : [name, schema];
    }),
  );
}

/** A palette may set any token some built-in preset sets, because the styles read all of them. */
function tokensOf(presetsByName: Record<string, IThemeConfigPreset>): string[] {
  return [...new Set(Object.values(presetsByName).flatMap((preset) => Object.keys(preset)))].sort((a, b) =>
    a.localeCompare(b),
  );
}

/** FNV-1a, only to detect a changed catalog: not a security boundary. */
function hashOf(text: string): string {
  let hash = 0x811c9dc5;

  for (const character of text) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
}

interface IPreviewV2Options {
  router: Router;
  body: HTMLElement;
  blocker: HTMLElement;
  /** Read in a watcher too: the menus the draft's header and footer name load once the schemas are there. */
  schemas: () => PageBuilderSchemaType | undefined;
  post: (type: string, data: unknown) => void;
  renderPage: (message: IRenderMessage) => Promise<void>;
  allowNavigation: (url: string | undefined) => void;
  applyLocale: (cultureName?: string) => Promise<void>;
  hasPreviewToken: () => boolean;
  sharedComponents?: Pick<SharedComponentOverlay, "setEnabled" | "findPlacementAt">;
  enqueue: (task: () => Promise<void>) => void;
}

export function createPreviewV2(options: IPreviewV2Options) {
  const { router, body, blocker, post } = options;
  const { setDraft, published, setPublished, ownDesign, setOwnDesign, theme: renderedTheme } = useThemeSnapshot();
  const { setOpenTemplate, lastResolution, setLastResolution } = useThemeTemplates();
  const { staticPagePreview, staticPagePreviewSubject } = useStaticPage();
  const { setColorModeOverride } = useDarkMode();
  const { themeFieldsSetByWhiteLabeling } = useWhiteLabeling();
  const { defaultStoreCulture } = useLanguages();
  const { groups, loadDraftMenus } = useThemeGroups();

  let isInspectorEnabled = false;
  let lastRender: IRenderMessage | undefined;
  let heldRender: IRenderMessage | undefined;
  let heldDraft: IThemeDraft | undefined;
  /** The message that answers an edit of the item: the render for the page, the draft for the header and footer. */
  let awaitedAnswer: AnswerKindType | undefined;
  /** Only the newest `themeSources` is answered and shown. */
  let lastThemeBuild = 0;
  /** An ended edit keeps its text until the designer answers it. */
  let endedEdit: (IEndedEdit & { answer: AnswerKindType }) | undefined;

  const overlay = new SectionOverlay(
    body,
    blocker,
    (selection, event) => {
      post("select", selection);
      startEditing(selection.blockId ?? selection.sectionId, event);
    },
    (sectionId) => post("hover", { sectionId }),
    (clientX, clientY) => options.sharedComponents?.findPlacementAt(clientX, clientY) ?? null,
  );

  const editor = new InlineTextEditor(
    blocker,
    (edit) => {
      awaitedAnswer = getAnswerKind(edit.itemId);
      const cultureName = isTranslatable(edit.itemId, edit.path) ? globals.cultureName : undefined;
      post("edit", { ...edit, cultureName });
    },
    (ended) => {
      const theme = heldDraft;
      const render = heldRender;
      heldDraft = undefined;
      heldRender = undefined;
      endedEdit = { ...ended, answer: getAnswerKind(ended.text.itemId) };

      if (theme) {
        showDraft(theme);
      }

      if (render) {
        options.enqueue(() => showRender(render));
      }
    },
  );

  watch(lastResolution, () => reportResolved());

  // `groups` resolves the draft's translatable settings, so a switch of language reads that language's menus too.
  watch(
    () =>
      renderedTheme.value?.isDraft
        ? findMenuNames(options.schemas(), [...groups.value.header, ...groups.value.footer])
        : [],
    (names) => void loadDraftMenus(names),
  );

  function isBlocking(): boolean {
    return isInspectorEnabled || options.hasPreviewToken() || lastRender === undefined;
  }

  function applyInteraction(): void {
    blocker.style.pointerEvents = isBlocking() ? "auto" : "none";
    overlay.setEnabled(isInspectorEnabled);
    options.sharedComponents?.setEnabled(isInspectorEnabled);
  }

  function isPageInputAllowed(): boolean {
    return editor.isEditing || !isBlocking();
  }

  function setInspector(isEnabled: boolean): void {
    isInspectorEnabled = isEnabled;
    if (!isEnabled) {
      editor.end();
    }
    applyInteraction();
  }

  function setColorScheme(scheme: "light" | "dark"): void {
    setColorModeOverride(scheme);
  }

  function applyDraft(theme: IThemeDraft): void {
    markAnswered("draft");
    showDraft(theme);
  }

  function showDraft(theme: IThemeDraft): void {
    // The echo of the text being edited would re-render it under the caret, so it waits for the edit like a render.
    if (editor.isEditing) {
      heldDraft = theme;
      return;
    }

    setDraft(theme);
    overlay.scheduleRender();
    settleEndedEdit("draft");
  }

  async function handleRender(message: IRenderMessage): Promise<void> {
    markAnswered("render");
    await showRender(message);
  }

  function markAnswered(kind: AnswerKindType): void {
    if (awaitedAnswer === kind) {
      awaitedAnswer = undefined;
    }
  }

  /** A refused edit is answered with the setting's old value, which renders as before, so the typed text is taken back. */
  function settleEndedEdit(kind: AnswerKindType): void {
    const ended = endedEdit;

    if (ended?.answer !== kind || awaitedAnswer === kind) {
      return;
    }

    endedEdit = undefined;

    if (readShownSetting(ended.text) === ended.text.value) {
      ended.revert();
    }
  }

  function getAnswerKind(itemId: string): AnswerKindType {
    return findItemIn(lastRender?.document.content ?? [], itemId) ? "render" : "draft";
  }

  function readShownSetting({ itemId, path }: IEditableText): unknown {
    const item = findItem(itemId);
    const shown = item ? resolveTranslatableValues(item, globals.cultureName, defaultStoreCulture.value) : undefined;

    return get(shown, path);
  }

  async function showRender(message: IRenderMessage): Promise<void> {
    if (editor.isEditing) {
      heldRender = message;
      return;
    }

    lastRender = message;
    await options.applyLocale(message.cultureName);
    await ensureSnapshotLanguage(message.cultureName);
    overlay.setLabels(message.sectionLabels ?? {});

    if (message.templateKey) {
      setOpenTemplate(message.templateKey, withHoverModel(message.document, message.model));
      staticPagePreview.value = undefined;

      if (message.url && router.currentRoute.value.fullPath !== message.url) {
        // The target page chooses after its data loads; the previous page's choice must not be reported until then.
        setLastResolution(undefined);
        options.allowNavigation(message.url);
        await router.push(message.url);
      }
    } else {
      setOpenTemplate(undefined);
      // On the preview route the template rules must see the real page, else the address the designer named.
      staticPagePreviewSubject.value = message.page ?? (message.url ? { permalink: message.url } : undefined);
      options.allowNavigation(undefined);
      await options.renderPage(message);
    }

    applyInteraction();
    body.style.visibility = "visible";

    await nextTick();

    const { sectionId, blockId, scroll } = message.selection ?? {};
    overlay.select(blockId ?? sectionId ?? null, blockId ? (sectionId ?? null) : null, !!scroll);
    reportResolved();
    settleEndedEdit("render");
  }

  async function ensureSnapshotLanguage(cultureName: string): Promise<void> {
    const current = published.value;

    if (!current || !globals.storeId || isThemeForLanguage(current, cultureName)) {
      return;
    }

    try {
      const theme = readThemeSnapshotResponse(
        await requestThemeSnapshot({ storeId: globals.storeId, cultureName }).response,
        cultureName,
      );
      setPublished(theme);
    } catch (error) {
      Logger.warn(`${LOG_SCOPE} The theme snapshot in ${cultureName} did not load`, error);
    }
  }

  function reportResolved(): void {
    const resolution = lastResolution.value;
    const render = lastRender;

    if (!resolution || !render || resolution.pageType !== getRenderPageType(render)) {
      return;
    }

    const data: IResolvedData = {
      url: render.templateKey ? router.currentRoute.value.fullPath : (render.url ?? router.currentRoute.value.fullPath),
      pageType: resolution.pageType,
      template: resolution.template,
      ruleId: resolution.ruleId,
      // A copy: the resolution is a readonly proxy, which postMessage cannot clone.
      rules: { template: resolution.rules.template, ruleId: resolution.rules.ruleId },
      overriddenByWhiteLabeling: themeFieldsSetByWhiteLabeling.value,
    };

    post("resolved", data);
  }

  function startEditing(itemId: string, event: MouseEvent): void {
    const item = findItem(itemId);

    if (item) {
      const shown = resolveTranslatableValues(item, globals.cultureName, defaultStoreCulture.value);
      editor.start(
        findEditableTexts(
          shown,
          (itemType, path) => isPlainTextSetting(options.schemas(), itemType, path),
          (itemType, path) => !!findSchemaField(options.schemas(), itemType, path)?.multiline,
        ),
        event.clientX,
        event.clientY,
      );
    }
  }

  function findItem(itemId: string): IThemeItem | undefined {
    const sources = [
      lastRender?.document.content ?? [],
      renderedTheme.value?.header?.content ?? [],
      renderedTheme.value?.footer?.content ?? [],
    ] as IThemeItem[][];

    return findItemIn(sources.flat(), itemId);
  }

  function isTranslatable(itemId: string, path: (string | number)[]): boolean {
    const item = findItem(itemId);
    const value: unknown = get(item, path);

    return (
      isTranslatableDictionary(value) || (!!item && !!findSchemaField(options.schemas(), item.type, path)?.translatable)
    );
  }

  /** Re-renders so data loaded as the previous preview user (prices, availability) loads again as the current one. */
  async function reload(): Promise<void> {
    // During an inline edit the newest render is the held one; the last shown predates the typed text.
    const render = heldRender ?? lastRender;

    if (!render) {
      return;
    }

    if (render.templateKey && render.url) {
      await router.push(DESIGNER_PREVIEW_PATH);
    }

    // The page renders anew from its top, so the selection is brought back into view.
    await showRender(render.selection ? { ...render, selection: { ...render.selection, scroll: true } } : render);
  }

  /**
   * Builds the theme folder the designer edits and answers with `themeBuilt`. The CSS shows at once unless it
   * breaks a rule Site Builder refuses CSS for, or nothing compiled (an error, no theme's name, no `index.scss`); then
   * the last safe build of the same design stays. Another design's build is taken off: the page shows the published
   * design, or the storefront's default without one. A folder's violations alone do not hold the CSS back.
   */
  async function buildTheme(theme: string, files: Record<string, string>): Promise<void> {
    lastThemeBuild += 1;

    const build = lastThemeBuild;
    const builtWith = import.meta.env.APP_VERSION;
    let data: IThemeBuiltData;

    try {
      const { compileTheme } = await import("./theme-compiler");
      const { css, sourcesHash, violations, hints, error, folder, isSafe } = await compileTheme(
        theme,
        files,
        renderedTheme.value?.assetsBaseUrl,
      );

      if (build !== lastThemeBuild) {
        return;
      }

      if (isSafe) {
        setOwnDesign({ name: theme, css, fonts: folder.fonts, preset: folder.preset, styles: folder.styles });
      } else {
        clearOtherBuild(theme);
      }

      data = { theme, css, sourcesHash, builtWith, violations, hints, ...(error === undefined ? {} : { error }) };
    } catch (error) {
      // A theme compiler chunk that fails to load answers with an error; the preview does not reload for it.
      ignoreChunkLoadFailure(error);
      Logger.error(`${LOG_SCOPE} The theme "${theme}" was not built`, error);

      if (build !== lastThemeBuild) {
        return;
      }

      clearOtherBuild(theme);

      const message = error instanceof Error ? error.message : String(error);

      data = { theme, css: "", sourcesHash: "", builtWith, violations: [], hints: [], error: message };
    }

    post("themeBuilt", data);
  }

  function clearOtherBuild(theme: string): void {
    if (ownDesign.value && ownDesign.value.name !== theme) {
      setOwnDesign(undefined);
    }
  }

  installLeavingLinkGuard(blocker);

  applyInteraction();

  return {
    applyDraft,
    handleRender,
    setInspector,
    setColorScheme,
    reload,
    hover: (sectionId: string | null) => overlay.hover(sectionId),
    refreshInteraction: applyInteraction,
    isPageInputAllowed,
    buildTheme,
  };
}

/** Mirrors which settings the preview protocol accepts inline edits for. */
export function isPlainTextSetting(
  schemas: PageBuilderSchemaType | undefined,
  itemType: string,
  path: (string | number)[],
): boolean {
  const field = findSchemaField(schemas, itemType, path);
  return field?.type === "string" && field.format !== "url";
}

export function findSchemaField(
  schemas: PageBuilderSchemaType | undefined,
  itemType: string,
  path: (string | number)[],
): IThemeSchemaField | undefined {
  const schema = (schemas?.sections[itemType] ?? schemas?.blocks[itemType]) as ISchemaWithSettings | undefined;
  const sharedFields = (schema?.includeShared ?? []).flatMap(
    (name) => (schemas?.shared[name] as ISchemaWithSettings | undefined)?.settings ?? [],
  );
  let fields: IThemeSchemaField[] | undefined = [...(schema?.settings ?? []), ...sharedFields];
  let field: IThemeSchemaField | undefined;

  for (const key of path.filter((step): step is string => typeof step === "string")) {
    field = fields?.find((candidate) => candidate.id === key);
    fields = field?.element;
  }

  return field;
}

function findItemIn(items: IThemeItem[], itemId: string): IThemeItem | undefined {
  return items.flatMap((item) => [item, ...(item.blocks ?? [])]).find((candidate) => candidate.id === itemId);
}

/** The store menus the items and their blocks name in settings the schemas type as a menu. */
function findMenuNames(schemas: PageBuilderSchemaType | undefined, items: IThemeItem[]): string[] {
  return items.flatMap((item) => [
    ...Object.entries(item).flatMap(([key, value]) =>
      typeof value === "string" && value && findSchemaField(schemas, item.type, [key])?.type === "menu" ? [value] : [],
    ),
    ...findMenuNames(schemas, item.blocks ?? []),
  ]);
}

function getRenderPageType(render: IRenderMessage): string {
  return render.templateKey ? getTemplatePageType(render.templateKey) : "page";
}

function withHoverModel(document: IThemePageDocument, model: IRenderMessage["model"]): IThemePageDocument {
  if (!model) {
    return document;
  }

  const item = withPreviewId(model);

  return { ...document, content: [...document.content, item] };
}

export type PreviewV2Type = ReturnType<typeof createPreviewV2>;
