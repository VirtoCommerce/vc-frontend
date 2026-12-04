import { useElementBounding, useThrottleFn } from "@vueuse/core";
import { computed, onBeforeUnmount, onMounted, ref, toValue, watch } from "vue";
import { isValidCssVariableName, readCssVar } from "@/ui-kit/utilities/css";
import { Logger } from "@/ui-kit/utilities/logger";
import type { CSSProperties, MaybeRefOrGetter, Ref } from "vue";

const AFFIX_TYPES = {
  FIXED_TOP: "FIXED_TOP",
  FIXED_BOTTOM: "FIXED_BOTTOM",
  ABSOLUTE: "ABSOLUTE",
  STATIC_BOTTOM: "STATIC_BOTTOM",
  STATIC: "STATIC",
} as const;

type AffixType = (typeof AFFIX_TYPES)[keyof typeof AFFIX_TYPES];

const DEFAULT_TOP_OFFSET_VAR = "--sticky-offset-top";
const DEFAULT_BOTTOM_OFFSET_VAR = "--sticky-offset-bottom";
const DEFAULT_THROTTLE_DELAY = 50;
const POSITION_TOLERANCE = 2;
const PX_LENGTH = /^(?:-?(?:\d+(?:\.\d*)?|\.\d+)px|0)$/;

interface ISmartStickyOptions {
  container: MaybeRefOrGetter<HTMLElement | null>;
  stickyElement: MaybeRefOrGetter<HTMLElement | null>;
  throttleDelay?: number;
  /**
   * Custom property holding the top offset, `--sticky-offset-top` by default: a name starting with `--`, its value a px
   * length. Read from the sticky element on every measure; the pinned element's `top` is `var(<name>, 0px)`.
   */
  topOffsetVar?: string;
  /** The bottom offset's custom property, `--sticky-offset-bottom` by default, on the same terms; it sets `bottom`. */
  bottomOffsetVar?: string;
  enabled?: MaybeRefOrGetter<boolean>;
  scrollContainer?: MaybeRefOrGetter<HTMLElement | Window>;
}

interface IDimensions {
  topSpacing: number;
  bottomSpacing: number;
  elementHeight: number;
  elementWidth: number;
  containerTop: number;
  containerHeight: number;
  viewportHeight: number;
  viewportTop: number;
  lastViewportTop: number;
}

interface IAffixTypeParams {
  isTaller: boolean;
  isScrollingDown: boolean;
  isScrollingUp: boolean;
  containerTop: number;
  containerBottom: number;
  viewportTop: number;
  viewportHeight: number;
  elementHeight: number;
  elementTop: number;
  topSpacing: number;
  bottomSpacing: number;
}

interface IUseSmartStickyReturn {
  style: Ref<CSSProperties>;
  isActive: Ref<boolean>;
  isStuckTop: Ref<boolean>;
  isStuckBottom: Ref<boolean>;
  update: () => Promise<void>;
  destroy: () => void;
}

const BOUNDING_OPTIONS = { windowResize: true, immediate: true };

const warnedOffsetNames = new Set<string>();

// Read on every measure: an offset can change while the page lives (a header that folds when it pins).
function readSpacing(element: HTMLElement, name: string): number {
  const value = readCssVar(name, element);

  if (import.meta.env.DEV && value && !PX_LENGTH.test(value) && !warnedOffsetNames.has(name)) {
    warnedOffsetNames.add(name);
    Logger.warn(`useSmartSticky: ${name} is "${value}"; an offset must be a px length.`);
  }

  return Number.parseFloat(value) || 0;
}

function checkShortElement(
  viewportTop: number,
  topSpacing: number,
  containerTop: number,
  elementHeight: number,
  containerBottom: number,
): AffixType {
  if (viewportTop + topSpacing < containerTop) {
    return AFFIX_TYPES.STATIC;
  }

  if (viewportTop + topSpacing + elementHeight <= containerBottom) {
    return AFFIX_TYPES.FIXED_TOP;
  }

  return AFFIX_TYPES.STATIC_BOTTOM;
}

function checkScrollingDown(
  elementBottom: number,
  viewportBottom: number,
  bottomSpacing: number,
  elementHeight: number,
  containerBottom: number,
): AffixType {
  if (elementBottom <= viewportBottom - bottomSpacing + POSITION_TOLERANCE) {
    const wouldBeBottom = viewportBottom - bottomSpacing - elementHeight;

    if (wouldBeBottom + elementHeight <= containerBottom + POSITION_TOLERANCE) {
      return AFFIX_TYPES.FIXED_BOTTOM;
    }

    return AFFIX_TYPES.STATIC_BOTTOM;
  }

  if (elementBottom >= containerBottom - POSITION_TOLERANCE) {
    return AFFIX_TYPES.STATIC_BOTTOM;
  }

  return AFFIX_TYPES.ABSOLUTE;
}

function checkScrollingUp(
  elementTop: number,
  viewportTop: number,
  topSpacing: number,
  containerTop: number,
): AffixType {
  if (elementTop >= viewportTop + topSpacing - POSITION_TOLERANCE) {
    const wouldBeTop = viewportTop + topSpacing;

    if (wouldBeTop >= containerTop - POSITION_TOLERANCE) {
      return AFFIX_TYPES.FIXED_TOP;
    }

    return AFFIX_TYPES.STATIC;
  }

  if (elementTop <= containerTop + POSITION_TOLERANCE) {
    return AFFIX_TYPES.STATIC;
  }

  return AFFIX_TYPES.ABSOLUTE;
}

function getAffixType(params: IAffixTypeParams): AffixType {
  const {
    isTaller,
    isScrollingDown,
    isScrollingUp,
    containerTop,
    containerBottom,
    viewportTop,
    viewportHeight,
    elementHeight,
    elementTop,
    topSpacing,
    bottomSpacing,
  } = params;

  const viewportBottom = viewportTop + viewportHeight;
  const elementBottom = elementTop + elementHeight;

  if (!isTaller) {
    return checkShortElement(viewportTop, topSpacing, containerTop, elementHeight, containerBottom);
  }

  if (elementTop < containerTop) {
    return AFFIX_TYPES.STATIC;
  }

  if (elementBottom > containerBottom) {
    return AFFIX_TYPES.STATIC_BOTTOM;
  }

  if (isScrollingDown) {
    return checkScrollingDown(elementBottom, viewportBottom, bottomSpacing, elementHeight, containerBottom);
  }

  if (isScrollingUp) {
    return checkScrollingUp(elementTop, viewportTop, topSpacing, containerTop);
  }

  if (viewportTop + topSpacing <= containerTop + POSITION_TOLERANCE) {
    return AFFIX_TYPES.STATIC;
  }

  return AFFIX_TYPES.ABSOLUTE;
}

export function useSmartSticky(options: ISmartStickyOptions): IUseSmartStickyReturn {
  const {
    container,
    stickyElement,
    throttleDelay = DEFAULT_THROTTLE_DELAY,
    topOffsetVar = DEFAULT_TOP_OFFSET_VAR,
    bottomOffsetVar = DEFAULT_BOTTOM_OFFSET_VAR,
    enabled = true,
    scrollContainer = globalThis.window,
  } = options;

  if (import.meta.env.DEV) {
    for (const name of [topOffsetVar, bottomOffsetVar]) {
      if (!isValidCssVariableName(name)) {
        Logger.warn(`useSmartSticky: "${name}" is not a custom property name; an offset variable starts with "--".`);
      }
    }
  }

  const style = ref<CSSProperties>({});
  const isActive = ref(false);
  const isStuckTop = ref(false);
  const isStuckBottom = ref(false);
  const translate = ref(0);

  const dimensions = ref<IDimensions>({
    topSpacing: 0,
    bottomSpacing: 0,
    elementHeight: 0,
    elementWidth: 0,
    containerTop: 0,
    containerHeight: 0,
    viewportHeight: 0,
    viewportTop: 0,
    lastViewportTop: 0,
  });

  const containerBounding = useElementBounding(container, BOUNDING_OPTIONS);
  const elementBounding = useElementBounding(stickyElement, BOUNDING_OPTIONS);

  const isEnabled = computed(() => toValue(enabled));

  function getScrollPosition(): number {
    const scrollEl = toValue(scrollContainer);

    if (scrollEl === globalThis.window) {
      return globalThis.window.scrollY || document.documentElement.scrollTop;
    }

    if (scrollEl instanceof HTMLElement) {
      return scrollEl.scrollTop;
    }

    return 0;
  }

  function updateDimensions(useDirectValues = false) {
    const element = toValue(stickyElement);

    if (!element || !toValue(container)) {
      return;
    }

    dimensions.value.viewportHeight = globalThis.window.innerHeight;
    dimensions.value.viewportTop = getScrollPosition();

    const containerEl = toValue(container);
    if (!containerEl) {
      return;
    }

    if (useDirectValues) {
      const containerRect = containerEl.getBoundingClientRect();
      const elementRect = element.getBoundingClientRect();

      dimensions.value.containerTop = containerRect.top + dimensions.value.viewportTop;
      dimensions.value.containerHeight = containerRect.height;

      dimensions.value.elementHeight = elementRect.height;
      dimensions.value.elementWidth = elementRect.width;
    } else {
      dimensions.value.containerTop = containerBounding.top.value + dimensions.value.viewportTop;
      dimensions.value.containerHeight = containerBounding.height.value;

      dimensions.value.elementHeight = elementBounding.height.value;
      dimensions.value.elementWidth = elementBounding.width.value;
    }

    dimensions.value.topSpacing = readSpacing(element, topOffsetVar);
    dimensions.value.bottomSpacing = readSpacing(element, bottomOffsetVar);
  }

  function calculatePosition(useDirectValues = false) {
    if (!isEnabled.value) {
      resetPosition();
      return;
    }

    const element = toValue(stickyElement);
    const containerEl = toValue(container);

    if (!element || !containerEl) {
      return;
    }

    updateDimensions(useDirectValues);

    const dims = dimensions.value;
    const { containerTop, containerHeight, elementHeight, viewportHeight, viewportTop, topSpacing, bottomSpacing } =
      dims;

    const containerBottom = containerTop + containerHeight;
    const elementTop = useDirectValues
      ? element.getBoundingClientRect().top + viewportTop
      : elementBounding.top.value + viewportTop;

    const isElementTallerThanViewport = elementHeight + topSpacing + bottomSpacing > viewportHeight;

    const isScrollingDown = viewportTop > dims.lastViewportTop;
    const isScrollingUp = viewportTop < dims.lastViewportTop;

    const affixType = getAffixType({
      isTaller: isElementTallerThanViewport,
      isScrollingDown,
      isScrollingUp,
      containerTop,
      containerBottom,
      viewportTop,
      viewportHeight,
      elementHeight,
      elementTop,
      topSpacing,
      bottomSpacing,
    });

    applyStyles(affixType, dims, elementTop, containerTop);

    isStuckTop.value = affixType === AFFIX_TYPES.FIXED_TOP;
    isStuckBottom.value = affixType === AFFIX_TYPES.FIXED_BOTTOM;
    isActive.value = affixType !== AFFIX_TYPES.STATIC;

    dims.lastViewportTop = viewportTop;
  }

  function applyStyles(affixType: AffixType, dims: IDimensions, elementTop: number, containerTop: number) {
    const element = toValue(stickyElement);

    if (!element) {
      return;
    }

    const baseStyle: CSSProperties = {
      left: "auto",
      right: "auto",
    };

    // Through the variable, not its number: an offset that changes after the last scroll moves the element at once.
    // An unset variable measures 0, hence the `0px` fallback.
    const stickyTopStyle: CSSProperties = {
      ...baseStyle,
      position: "sticky",
      top: `var(${topOffsetVar}, 0px)`,
      bottom: "auto",
    };

    const stickyBottomStyle: CSSProperties = {
      ...baseStyle,
      position: "sticky",
      top: "auto",
      bottom: `var(${bottomOffsetVar}, 0px)`,
      alignSelf: "flex-end",
    };

    switch (affixType) {
      case AFFIX_TYPES.FIXED_TOP: {
        style.value = stickyTopStyle;
        translate.value = elementTop - containerTop;
        break;
      }

      case AFFIX_TYPES.STATIC: {
        style.value = stickyTopStyle;
        translate.value = 0;
        break;
      }

      case AFFIX_TYPES.FIXED_BOTTOM: {
        style.value = stickyBottomStyle;
        translate.value = elementTop - containerTop;
        break;
      }

      case AFFIX_TYPES.STATIC_BOTTOM: {
        style.value = stickyBottomStyle;
        translate.value = dims.containerHeight - dims.elementHeight;
        break;
      }

      case AFFIX_TYPES.ABSOLUTE: {
        translate.value = elementTop - containerTop;
        style.value = {
          ...baseStyle,
          position: "absolute",
          top: `${translate.value}px`,
          bottom: "auto",
        };

        break;
      }
    }
  }

  function resetPosition() {
    style.value = {
      position: "static",
    };
    isActive.value = false;
    isStuckTop.value = false;
    isStuckBottom.value = false;
    translate.value = 0;
  }

  const update = useThrottleFn(() => calculatePosition(false), throttleDelay);
  const updateImmediate = () => calculatePosition(false);
  const updateImmediateWithDirectValues = () => calculatePosition(true);

  let resizeObserver: ResizeObserver | null = null;

  function attachListeners() {
    const scrollEl = toValue(scrollContainer);

    if (scrollEl === globalThis.window) {
      globalThis.window.addEventListener("scroll", update, { passive: true });
      globalThis.window.addEventListener("resize", update);
    } else if (scrollEl instanceof HTMLElement) {
      scrollEl.addEventListener("scroll", update, { passive: true });
    }

    const element = toValue(stickyElement);
    const containerEl = toValue(container);

    if (element && containerEl) {
      resizeObserver = new ResizeObserver(() => {
        updateImmediateWithDirectValues();
      });

      resizeObserver.observe(element);
      resizeObserver.observe(containerEl);
    }
  }

  function detachListeners() {
    const scrollEl = toValue(scrollContainer);

    if (scrollEl === globalThis.window) {
      globalThis.window.removeEventListener("scroll", update);
      globalThis.window.removeEventListener("resize", update);
    } else if (scrollEl instanceof HTMLElement) {
      scrollEl.removeEventListener("scroll", update);
    }

    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
  }

  function destroy() {
    detachListeners();
    resetPosition();
  }

  onMounted(() => {
    attachListeners();
    void update();
  });

  watch([stickyElement, container], () => {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    attachListeners();
  });

  onBeforeUnmount(() => {
    destroy();
  });

  watch([elementBounding.height, containerBounding.height], updateImmediate);

  watch(isEnabled, (value) => {
    if (value) {
      void update();
    } else {
      resetPosition();
    }
  });

  return {
    style,
    isActive,
    isStuckTop,
    isStuckBottom,
    update,
    destroy,
  };
}
