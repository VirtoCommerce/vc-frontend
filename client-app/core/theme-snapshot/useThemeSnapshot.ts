import { createGlobalState } from "@vueuse/core";
import { computed, readonly, ref, shallowRef } from "vue";
import { useLanguages } from "@/core/composables/useLanguages";
import { toNonEmptyString } from "@/core/utilities/common";
import { readDraftDesign } from "./bundled-design";
import { isSiteBuilderEnabled } from "./enabled";
import { resolveTranslatableValues } from "./translatable";
import type { IPublishedTheme, IThemeDraft, IThemeOwnViewDesign, IThemeView } from "./types";

/** `theme` is `undefined` while the storefront renders its built-in templates. */
function _useThemeSnapshot() {
  const { currentLanguage, defaultStoreCulture } = useLanguages();
  const published = shallowRef<IPublishedTheme>();
  const draft = shallowRef<IThemeDraft>();
  const hasFailed = ref(false);
  const isRejected = ref(false);
  const isNull = ref(false);
  /** The own design of a signed preview link, or built from the designer's sources, in place of the published one. */
  const ownDesign = shallowRef<IThemeOwnViewDesign>();
  /** A published design whose CSS failed to load: the bundled design shows instead. */
  const rejectedCssUrl = ref<string>();
  /** The theme's design the page shows: set once its CSS is in, cleared when the bundled design is back. */
  const shownDesign = shallowRef<IThemeOwnViewDesign>();

  const theme = computed<IThemeView | undefined>(() => {
    const snapshot = published.value?.snapshot;
    const parts = draft.value;

    if (!snapshot && !parts) {
      return undefined;
    }

    // A bundled design has no CSS of its own to fail.
    const isDesignRejected = rejectedCssUrl.value !== undefined && snapshot?.design?.cssUrl === rejectedCssUrl.value;
    const publishedDesign = isDesignRejected ? undefined : snapshot?.design;
    // The draft's pick of a bundled design outranks an own one; `null` picks the storefront's.
    const draftDesign = readDraftDesign(parts?.design);
    const chosenDesign = draftDesign === undefined ? (ownDesign.value ?? publishedDesign) : (draftDesign ?? undefined);
    const design = parts?.isVersion ? publishedDesign : chosenDesign;
    const palette = parts?.palette === undefined ? snapshot?.palette : (parts.palette ?? undefined);
    const styles = parts?.styles === undefined ? snapshot?.styles : (parts.styles ?? undefined);

    return {
      rules: parts?.rules ?? snapshot?.rules,
      templates: parts?.templates ?? snapshot?.templates ?? {},
      header: parts?.header ?? snapshot?.header,
      footer: parts?.footer ?? snapshot?.footer,
      brand: parts?.brand ?? snapshot?.brand ?? {},
      // An own design brings its own preset and styles, once its CSS is shown; a bundled one keeps the theme's.
      palette: shownDesign.value ? shownDesign.value.preset : palette,
      styles: shownDesign.value ? shownDesign.value.styles : styles,
      design,
      customSections: parts?.customSections ?? snapshot?.customSections ?? {},
      assetsBaseUrl: toNonEmptyString(snapshot?.assetsBaseUrl) ?? toNonEmptyString(parts?.assetsBaseUrl),
      menus: published.value?.menus ?? [],
      isDraft: !!parts && !parts.isLookOnly,
    };
  });

  function localizeThemeDraft<T>(value: T): T {
    // Only the designer's draft can hold translatable dictionaries; a published snapshot has one language.
    return theme.value?.isDraft
      ? resolveTranslatableValues(value, currentLanguage.value?.cultureName ?? "", defaultStoreCulture.value)
      : value;
  }

  function setPublished(value: IPublishedTheme | null): void {
    published.value = value ?? undefined;
    isNull.value = value === null;
    hasFailed.value = false;
    isRejected.value = false;
  }

  function setFailed(isRequestRejected = false): void {
    hasFailed.value = true;
    isRejected.value ||= isRequestRejected;
  }

  function setDraft(value: IThemeDraft | undefined): void {
    draft.value = value;
  }

  function setOwnDesign(value: IThemeOwnViewDesign | undefined): void {
    ownDesign.value = value;
  }

  function setShownDesign(value: IThemeOwnViewDesign | undefined): void {
    shownDesign.value = value;
  }

  function rejectDesign(cssUrl: string): void {
    rejectedCssUrl.value = cssUrl;
  }

  const hasNoTheme = computed(() => isNull.value && (!draft.value || !!draft.value.isLookOnly));

  /** Off for a store without a theme too: its storefront looks as without Site Builder. */
  function isThemeApplied(): boolean {
    return isSiteBuilderEnabled() && !hasNoTheme.value;
  }

  return {
    theme,
    localizeThemeDraft,
    published: readonly(published),
    draft: readonly(draft),
    hasFailed: readonly(hasFailed),
    /** The backend refused the request itself, so it is not asked again until a snapshot is accepted. */
    isRejected: readonly(isRejected),
    /** `false` until a snapshot is accepted, and after a failed request. */
    hasNoTheme,
    isThemeApplied,
    setPublished,
    /** @deprecated Use `setPublished`: a late snapshot applies at once. */
    setLate: (value: IPublishedTheme | null): void => setPublished(value),
    /** @deprecated Always `false`: no snapshot waits for a navigation. */
    promoteLate: (): boolean => false,
    setFailed,
    setDraft,
    ownDesign: readonly(ownDesign),
    setOwnDesign,
    shownDesign: readonly(shownDesign),
    setShownDesign,
    rejectDesign,
  };
}

export const useThemeSnapshot = createGlobalState(_useThemeSnapshot);
