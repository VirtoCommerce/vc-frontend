import { shallowRef } from "vue";
import { useFetch, useGlobalInterceptors } from "@/core/api/common";
import { getMe } from "@/core/api/graphql/account/queries/getMe";
import { useLanguages } from "@/core/composables/useLanguages";
import { useWhiteLabeling } from "@/core/composables/useWhiteLabeling";
import { globals, setGlobals } from "@/core/globals";
import { getThemeVariableName } from "@/core/plugins/config.plugin";
import { getBuilderOrigin, isSiteBuilderEnabled, isPreviewV2Frame, PREVIEW_PROTOCOL } from "@/core/theme-snapshot";
import { DESIGNER_PREVIEW_PATH, THEME_PREVIEW_PARAMS } from "@/core/theme-snapshot/query";
import { Logger } from "@/core/utilities";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import { useStaticPage } from "@/shared/static-content";
import { templateBlocks } from "@/shared/static-content/components";
import {
  addBuilderMessageListener,
  createPreviewLoadedNotifier,
  isGalleryMessage,
  isPreviewV2Type,
  withPreviewId,
} from "./builder-preview.protocol";
import PreviewPage from "./components/preview-page.vue";
import ScrollToElement from "./components/scroll-to-element.vue";
import { watchCustomSectionCatalog } from "./custom-sections-catalog";
import { buildPreviewCatalog, createPreviewV2 } from "./preview-v2";
import { getRegisteredComponents } from "./register-components";
import { loadSchemaTranslations, translateSchemaTexts } from "./schema-translations";
import {
  SHARED_COMPONENT_END_ANCHOR_ID,
  SharedComponentOverlay,
  normalizeSharedComponentBoundaries,
} from "./shared-component-overlay";
import { getPreviewCultureName, getPreviewPageId, guardPreviewNavigation, installPageInputGuard } from "./utils";
import type {
  GalleryMessageType,
  IRenderMessage,
  PreviewV2MessageType,
  TransferDataType,
} from "./builder-preview.protocol";
import type { PageBuilderPluginOptionsType } from "./models/PageBuilderPluginOptionsType";
import type { PageBuilderSchemaType } from "./models/PageBuilderSchemaType";
import type { PreviewV2Type } from "./preview-v2";
import type { ConnectTokenResponseType, IThemeConfig } from "@/core/types";
import type { IPageContent } from "@/shared/static-content/types";
import type { App, ShallowRef } from "vue";
import type { Router } from "vue-router";
import StaticPage from "@/pages/static-page.vue";

templateBlocks["scroll-to"] = ScrollToElement;

const { staticPagePreview } = useStaticPage();

// Switch the storefront preview to the edited page's language without touching the URL (VCST-5219).
// The designer preview runs on a fixed `/designer-preview` route (vue-router base ""), so we must not
// add a `/{lang}` prefix here; we re-apply the locale through the shared seam (app messages, UI kit
// and module bundles, number formats) and update globals.cultureName, which drives
// content-localized GraphQL queries on the next block remount.
async function applyPreviewLocale(rawCultureName?: string): Promise<void> {
  try {
    const { applyLocale, normalizeToSupportedCulture } = useLanguages();
    const cultureName = normalizeToSupportedCulture(rawCultureName);

    if (!cultureName || cultureName === globals.cultureName || !globals.i18n) {
      return;
    }

    await applyLocale(globals.i18n, cultureName, { rewriteUrl: false });
    setGlobals({ cultureName });
  } catch (error) {
    // Never propagate: the message handler reveals the preview body right after this, and a failed
    // locale switch must degrade to the boot language — not leave the preview permanently hidden.
    Logger.error("Failed to apply the preview locale", error);
  }
}

function scrollToSection(sectionId: string) {
  requestAnimationFrame(() => {
    const element = document.getElementById("__scroll__" + sectionId);
    if (element) {
      const rect = measureElement(element);
      const targetPosition = (rect.top || 0) - window.innerHeight / 10;
      window.scroll({ top: targetPosition, behavior: "smooth" });
    }
  });
}

async function updatePreview(
  data: TransferDataType,
  options: { router: Router },
  sharedComponentOverlay: SharedComponentOverlay | null,
) {
  const template = data.template;
  if (!template) {
    return;
  }

  const model: IPageContent | undefined = data.model ? withPreviewId(data.model) : undefined;
  const content = model ? [...template.content, model] : template.content;
  const newTemplate = { ...template, content: <IPageContent[]>[] };

  content.forEach((block: IPageContent) => {
    newTemplate.content.push({ type: "scroll-to", id: "__scroll__" + block.id }, block);
  });
  newTemplate.content.push({ type: "scroll-to", id: `__scroll__${SHARED_COMPONENT_END_ANCHOR_ID}` });

  if (!data.templateKey) {
    if (templateUrl) {
      await options.router.push(DESIGNER_PREVIEW_PATH);
    }
    staticPagePreview.value = newTemplate;
  } else if (templateUrl) {
    await options.router.push(templateUrl);
  }
  templateUrl = undefined;

  sharedComponentOverlay?.update(
    content.map((block) => block.id),
    normalizeSharedComponentBoundaries(data.sharedComponentBoundaries),
  );

  // Remember the initially selected section for scroll restoration after auth changes
  if (data.sectionId) {
    initialSectionId = data.sectionId;
  }

  if (pendingScrollRestore) {
    pendingScrollRestore = false;
    if (initialSectionId) {
      scrollToSection(initialSectionId);
    }
  } else if (data.type === "page" && initialSectionId) {
    scrollToSection(initialSectionId);
  }
}

function updateSettings(app: App, settings: IThemeConfig) {
  const keys = Object.entries(settings);

  keys.forEach(([key, value]) => {
    (app.config.globalProperties.$cfg as Record<string, unknown>)[key] = value;
  });

  keys
    .filter(([key]) => key?.startsWith("color"))
    .forEach(([key, value]) => {
      document.documentElement.style.setProperty(getThemeVariableName(key), value as string);
    });
}

export function measureElement(element: HTMLElement): {
  top?: number;
  left?: number;
  height?: number;
  width?: number;
} {
  const target = element;
  const target_width = target.offsetWidth;
  const target_height = target.offsetHeight;
  let rect = {};
  let gleft = 0;
  let gtop = 0;

  const moonwalk = function (_parent: HTMLElement | null) {
    if (_parent) {
      gleft += _parent.offsetLeft;
      gtop += _parent.offsetTop;
      moonwalk(<HTMLElement>_parent.offsetParent);
    } else {
      rect = {
        top: target.offsetTop + gtop,
        left: target.offsetLeft + gleft,
        height: target_height,
        width: target_width,
      };
      return rect;
    }
  };
  moonwalk(<HTMLElement>target.offsetParent);
  return rect;
}

let templateUrl: string | undefined;
let allowedNavigation: string | undefined;
let previewToken: string | null | undefined;
let previewUserId: string | null | undefined;
let originalUserId: string | undefined;
let originalOrganizationId: string | undefined;
let pendingScrollRestore = false;
let initialSectionId: string | undefined;
let authRenewTimer: ReturnType<typeof setTimeout> | undefined;

const PREVIEW_GRANT_TYPE = "site_builder_preview";
const AUTH_RENEW_LEAD_SECONDS = 60;

function modifyRequests() {
  const { onRequest } = useGlobalInterceptors();

  // Take all previously registered interceptors (e.g. auth plugin)
  // and replace them with a single wrapper that runs them sequentially,
  // then applies preview overrides last.
  // This avoids the Promise.all race where auth's async refresh()
  // could overwrite the preview Authorization header.
  const existingInterceptors = onRequest.value.splice(0);

  onRequest.value.push(async (input, init) => {
    for (const intercept of existingInterceptors) {
      await intercept(input, init);
    }

    if (!init) {
      return;
    }

    // Only add x-template-builder header to HTTP requests (where init.headers exists),
    // not to WebSocket connectionParams (where init is a plain object).
    if (init.headers) {
      Object.assign(init.headers, { ["x-template-builder"]: "preview-mode" });
    }

    // Override Authorization on both init.headers and init itself,
    // because auth plugin may place it on either depending on
    // whether init.headers existed (HTTP requests vs WebSocket connectionParams).
    const target = init as Record<string, unknown>;
    if (previewToken) {
      if (init.headers) {
        (init.headers as Record<string, string>).Authorization = `Bearer ${previewToken}`;
      }
      target.Authorization = `Bearer ${previewToken}`;
    } else if (previewToken === null) {
      if (init.headers) {
        delete (init.headers as Record<string, string>).Authorization;
      }
      delete target.Authorization;
    }
  });
}

/** Largest value a CSS `z-index` accepts (2^31 - 1) — keeps the blocker above every storefront element. */
const MAX_Z_INDEX = 2147483647;

/** Leaves the gallery's answer time for its icons and fonts within the 10 s the designer waits. */
const GALLERY_LOCALE_WAIT_MS = 3000;

function createOverlay(
  builderOrigin: string,
  isHoverReportedByPreviewV2: () => boolean,
  isPageInputAllowed: () => boolean,
): {
  bodyEl: HTMLElement | null;
  blocker: HTMLElement | null;
  sharedComponentOverlay: SharedComponentOverlay | null;
} {
  const bodyEl = document.getElementsByTagName("body").item(0);

  if (!bodyEl) {
    return { bodyEl: null, blocker: null, sharedComponentOverlay: null };
  }

  bodyEl.style.visibility = "hidden";
  bodyEl.style.position = "relative";
  const interactiveBlocker = document.createElement("div");
  // Cover the whole viewport and sit above every storefront element (sticky header, language
  // selector, etc.) so no in-preview interaction is possible inside the designer. This is what
  // prevents the user from switching the storefront language and hitting the `/fr/designer-preview`
  // 404 — the preview simply follows the edited page's language instead (VCST-5219).
  interactiveBlocker.style.position = "fixed";
  interactiveBlocker.style.inset = "0";
  interactiveBlocker.style.zIndex = String(MAX_Z_INDEX);
  interactiveBlocker.style.background = "transparent";
  interactiveBlocker.style.pointerEvents = "auto";
  bodyEl.appendChild(interactiveBlocker);
  installPageInputGuard(interactiveBlocker, isPageInputAllowed);

  const postSectionMessage = (type: "select" | "hover", sectionId: string | null) => {
    postToDesigner(builderOrigin, type, { sectionId });
  };
  const sharedComponentOverlay = new SharedComponentOverlay(
    bodyEl,
    interactiveBlocker,
    (placementId) => postSectionMessage("select", placementId),
    (placementId) => {
      // Protocol 2 reports placements with the sections from one listener, so a late report cannot undo a newer one.
      if (!isHoverReportedByPreviewV2()) {
        postSectionMessage("hover", placementId);
      }
    },
  );

  return { bodyEl, blocker: interactiveBlocker, sharedComponentOverlay };
}

interface IPreviewContext {
  app: App;
  options: PageBuilderPluginOptionsType;
  builderOrigin: string;
  bodyEl: HTMLElement | null;
  blocker: HTMLElement | null;
  sharedComponentOverlay: SharedComponentOverlay | null;
  loadedNotifier: ReturnType<typeof createPreviewLoadedNotifier>;
  schemas: ShallowRef<PageBuilderSchemaType | undefined>;
  previewV2?: PreviewV2Type;
  galleryGate: ReturnType<typeof createGalleryGate>;
  enqueue: (task: () => Promise<void>) => void;
}

function getPreviewV2(context: IPreviewContext): PreviewV2Type | undefined {
  if (!context.previewV2 && isSiteBuilderEnabled() && context.bodyEl && context.blocker) {
    const { router } = context.options;

    context.previewV2 = createPreviewV2({
      router,
      body: context.bodyEl,
      blocker: context.blocker,
      schemas: () => context.schemas.value,
      post: (type, data) => postToDesigner(context.builderOrigin, type, data),
      renderPage: async (message) => {
        if (router.currentRoute.value.path !== DESIGNER_PREVIEW_PATH) {
          await router.push(DESIGNER_PREVIEW_PATH);
        }
        await updatePreview(toTransferData(message), context.options, context.sharedComponentOverlay);
      },
      allowNavigation: (url) => {
        allowedNavigation = url;
      },
      applyLocale: async (cultureName) => {
        await applyPreviewLocale(cultureName);
        context.galleryGate.open();
      },
      hasPreviewToken: () => !!previewToken,
      sharedComponents: context.sharedComponentOverlay ?? undefined,
      enqueue: context.enqueue,
    });
  }

  return context.previewV2;
}

function toTransferData(message: IRenderMessage): TransferDataType {
  return {
    source: "builder",
    type: "page",
    template: message.document,
    model: message.model,
    cultureName: message.cultureName,
    sharedComponentBoundaries: message.sharedComponentBoundaries,
  };
}

/** Opens once the first render's language is applied, or a time after the first wait when that does not happen. */
function createGalleryGate(): { open: () => void; wait: () => Promise<void> } {
  let open = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });

  return {
    open,
    wait: () => {
      timer ??= setTimeout(open, GALLERY_LOCALE_WAIT_MS);
      return opened;
    },
  };
}

async function answerGallery(context: IPreviewContext, data: GalleryMessageType): Promise<void> {
  try {
    await context.galleryGate.wait();
    const { answerDesignGallery } = await import("./scene-kit");
    await answerDesignGallery(context.app, data, (type, reply) => postToDesigner(context.builderOrigin, type, reply));
  } catch (error) {
    // The designer shows its gallery without the answer; the preview does not reload for it.
    ignoreChunkLoadFailure(error);
    Logger.error(`[builder-preview] Failed to load the answer to "${data.type}"`, error);
  }
}

async function handlePreviewV2Message(context: IPreviewContext, data: PreviewV2MessageType): Promise<void> {
  const previewV2 = getPreviewV2(context);

  if (!previewV2) {
    Logger.warn(
      `[builder-preview] The preview protocol ${PREVIEW_PROTOCOL} needs site_builder_enabled: ignored "${data.type}"`,
    );
    return;
  }

  switch (data.type) {
    case "draft":
      previewV2.applyDraft(data.theme);
      break;
    case "render":
      await previewV2.handleRender(data);
      break;
    case "inspector":
      previewV2.setInspector(data.enabled);
      break;
    case "colorScheme":
      previewV2.setColorScheme(data.scheme);
      break;
    case "themeSources":
      // Off the queue: renders do not wait for a build.
      void previewV2.buildTheme(data.theme, data.files);
      break;
    case "sceneKit":
    case "sceneLook":
    case "presets":
      void answerGallery(context, data);
      break;
  }
}

async function handleMessage(context: IPreviewContext, data: TransferDataType | PreviewV2MessageType) {
  if (isPreviewV2Type(data.type)) {
    await handlePreviewV2Message(context, data as PreviewV2MessageType);
    return;
  }

  const { app, options, bodyEl, sharedComponentOverlay, loadedNotifier } = context;
  const message = data as TransferDataType;

  if (message.type === "connect") {
    if (message.protocol === PREVIEW_PROTOCOL) {
      getPreviewV2(context);
    }
    loadedNotifier.announce();
    return;
  }

  // Render the preview in the edited page's language before it becomes visible (VCST-5219),
  // so a non-default-language page never flashes in the store default language.
  await applyPreviewLocale(message.cultureName);

  // Protocol 2 reveals the page on first render; `auth` can precede `previewV2` when this listener missed `connect`.
  if (bodyEl && !context.previewV2 && message.type !== "auth") {
    bodyEl.style.visibility = "visible";
  }

  switch (message.type) {
    case "changed":
    case "update":
    case "remove":
    case "add":
    case "reload":
    case "page":
    case "swap":
    case "preview":
      await updatePreview(message, options, sharedComponentOverlay);
      break;

    case "hover":
      sharedComponentOverlay?.highlight(message.sectionId ?? null);
      context.previewV2?.hover(message.sectionId ?? null);
      break;
    case "select":
      if (message.sectionId) {
        initialSectionId = message.sectionId;
        if (!sharedComponentOverlay?.scrollToPlacement(message.sectionId)) {
          scrollToSection(message.sectionId);
        }
      }
      break;
    case "navigate": {
      // we will know about template it or not in the next message
      templateUrl = message.url;
      break;
    }
    case "settings":
      if (message.settings) {
        updateSettings(app, message.settings);
      }
      break;
    case "auth":
      await applyAuth(context, message);
      break;
    default:
      Logger.warn(`Unknown message type: ${message.type}`);
  }
}

async function applyAuth(context: IPreviewContext, message: TransferDataType): Promise<void> {
  clearTimeout(authRenewTimer);
  authRenewTimer = undefined;

  const { token, userId, renewal } = await resolvePreviewAuth(message);

  if (renewal) {
    authRenewTimer = setTimeout(() => postAuthRenew(context, renewal.userId), renewal.delaySeconds * 1000);
  }

  // A renewed token of the user shown: their organization, branding and loaded data stay right.
  if (userId === previewUserId && !!token === !!previewToken) {
    previewToken = token;
    return;
  }

  previewToken = token;
  // An impersonation token keeps clicks blocked even with the inspector off, from before the user's data loads.
  context.previewV2?.refreshInteraction();
  previewUserId = userId;
  if (!originalUserId) {
    originalUserId = globals.userId;
    originalOrganizationId = globals.organizationId;
  }
  const organizationId = userId ? await getPreviewUserOrganizationId(userId) : originalOrganizationId;
  const isOrganizationChanged = organizationId !== globals.organizationId;
  setGlobals({ userId: userId || originalUserId, organizationId });
  if (isOrganizationChanged) {
    await loadOrganizationBranding();
  }
  // Remounts every block under the new token; protocol 2 restores the scroll on its own reload.
  pendingScrollRestore = !context.previewV2;
  staticPagePreview.value = undefined;
  context.sharedComponentOverlay?.update([], []);
  await context.previewV2?.reload();
}

async function resolvePreviewAuth(message: TransferDataType): Promise<{
  token: string | null;
  userId: string | null;
  renewal?: { userId: string; delaySeconds: number };
}> {
  const userId = message.userId || null;

  if (!message.code || !userId) {
    return { token: message.token?.access_token || null, userId };
  }

  const response = await exchangePreviewCode(message.code);

  if (!response) {
    return { token: null, userId: null, renewal: { userId, delaySeconds: 0 } };
  }

  return {
    token: response.accessToken,
    userId,
    renewal: { userId, delaySeconds: Math.max(0, response.expiresIn - AUTH_RENEW_LEAD_SECONDS) },
  };
}

/** The storefront host must mint the token: one minted on the platform host fails its issuer check here. */
async function exchangePreviewCode(code: string): Promise<{ accessToken: string; expiresIn: number } | null> {
  try {
    const { error, data } = await useFetch("/connect/token", {
      onFetchError: (context) => context,
      updateDataOnError: true,
    })
      .post(new URLSearchParams({ grant_type: PREVIEW_GRANT_TYPE, code }), "application/x-www-form-urlencoded")
      .json<ConnectTokenResponseType>();
    const accessToken = data.value?.access_token;
    const expiresIn = data.value?.expires_in;

    if (error.value || !accessToken || !expiresIn) {
      Logger.error("[builder-preview] Failed to exchange the preview code", data.value?.error ?? error.value);
      return null;
    }

    return { accessToken, expiresIn };
  } catch (e) {
    Logger.error("[builder-preview] Failed to exchange the preview code", e);
    return null;
  }
}

function postAuthRenew(context: IPreviewContext, userId: string): void {
  postToDesigner(context.builderOrigin, "authRenew", { userId });
}

function postToDesigner(builderOrigin: string, type: string, data: unknown): void {
  window.parent.postMessage({ source: "preview", type, data }, builderOrigin);
}

async function getPreviewUserOrganizationId(userId: string): Promise<string | undefined> {
  try {
    return (await getMe(userId))?.contact?.organizationId ?? undefined;
  } catch (error) {
    Logger.error("[builder-preview] Failed to read the previewed user's organization", error);
    return undefined;
  }
}

/** An organization's white-labeling replaces the store's branding for its members. */
async function loadOrganizationBranding(): Promise<void> {
  try {
    await useWhiteLabeling().fetchWhiteLabelingSettings();
  } catch {
    // Already logged; the preview keeps the branding it has.
  }
}

/** Handlers await (locale switch, navigation), so without a queue an older message could apply after a newer one. */
function createMessageQueue(): (task: () => Promise<void>) => void {
  let messageQueue: Promise<void> = Promise.resolve();

  async function run(task: () => Promise<void>): Promise<void> {
    try {
      await task();
    } catch (error) {
      // Never break the chain: a failed message must not stall every following one.
      Logger.error("Failed to handle the builder preview message", error);
    }
  }

  return (task) => {
    messageQueue = messageQueue.then(() => run(task));
  };
}

function handleMessages(context: IPreviewContext) {
  return addBuilderMessageListener(window, context.builderOrigin, window.parent, (data) => {
    // The design gallery gives up on an answer after a time, so it waits for the first render's language only.
    if (context.previewV2 && isGalleryMessage(data)) {
      void answerGallery(context, data);
      return;
    }

    context.enqueue(() => handleMessage(context, data));
  });
}

function modifyRoutes(router: Router, mode: "preview" | "designer") {
  if (mode === "designer") {
    staticPagePreview.value = { settings: {}, content: [] };
  }
  const routes = router.getRoutes();
  const matcher = routes.find((x) => x.name === "Matcher")!;
  router.removeRoute("Matcher");
  router.addRoute({
    path: DESIGNER_PREVIEW_PATH,
    name: "StaticPage",
    component: mode === "preview" ? PreviewPage : StaticPage,
    props: true,
    meta: { public: true },
  });
  router.addRoute(matcher);

  router.beforeEach((to, from, next) => guardPreviewNavigation(to, from, next, allowedNavigation));
}

// eslint-disable-next-line no-restricted-exports
export default {
  install: async (app: App, options: PageBuilderPluginOptionsType) => {
    modifyRequests();

    const builderOrigin = getBuilderOrigin();

    modifyRoutes(options.router, builderOrigin ? "designer" : "preview");

    if (builderOrigin) {
      const loadedNotifier = createPreviewLoadedNotifier(window.parent, builderOrigin);
      const context: IPreviewContext = {
        app,
        options,
        builderOrigin,
        loadedNotifier,
        schemas: shallowRef(),
        galleryGate: createGalleryGate(),
        enqueue: createMessageQueue(),
        // Protocol 1 never lets the page take input; protocol 2 does with the inspector off.
        ...createOverlay(
          builderOrigin,
          () => !!context.previewV2,
          () => !!context.previewV2?.isPageInputAllowed(),
        ),
      };
      handleMessages(context);

      const registeredSchemas = await getRegisteredComponents();

      if (isPreviewV2Frame()) {
        // The Angular designer of protocol 1 takes plain texts.
        const translatedSchemas = translateSchemaTexts(registeredSchemas, await loadSchemaTranslations());
        watchCustomSectionCatalog(translatedSchemas, (schemas, kit) => {
          context.schemas.value = schemas;
          loadedNotifier.setData(buildPreviewCatalog(schemas, kit));
        });
      } else {
        context.schemas.value = registeredSchemas;
        loadedNotifier.setData(registeredSchemas);
      }

      await options.router.push(DESIGNER_PREVIEW_PATH);
    } else {
      // Preserve both pageId and cultureName so a refreshed or shared standalone-preview URL keeps
      // rendering in the page's language instead of the store default (VCST-5219).
      const query = new URLSearchParams();
      const pageId = getPreviewPageId();
      if (pageId) {
        query.set("pageId", pageId);
      }
      const cultureName = getPreviewCultureName();
      if (cultureName) {
        query.set("cultureName", cultureName);
      }
      const current = new URLSearchParams(globalThis.location.search);
      Object.values(THEME_PREVIEW_PARAMS).forEach((name) => {
        const value = current.get(name);
        if (value) {
          query.set(name, value);
        }
      });
      await options.router.push(`${DESIGNER_PREVIEW_PATH}?${query.toString()}`);
    }
  },
};
