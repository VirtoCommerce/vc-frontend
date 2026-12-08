import { cloneDeep } from "lodash-es";
import { globals } from "../../globals";
import { getCategoryRoute } from "../categories";
import { isSafeLinkUrl } from "../common";
import type { ExtendedMenuLinkType } from "../../types";
import type { Category, MenuLinkType } from "@/core/api/graphql/types";
import type { RouteLocationNormalizedLoaded } from "vue-router";

/**
 * Whether a menu link is the current page's. A link that owns pages beyond its route record declares the rule
 * itself (`activeWhen`); every other link keeps vue-router's record match.
 */
export function isMenuLinkActive(
  link: ExtendedMenuLinkType,
  route: RouteLocationNormalizedLoaded,
  isRecordActive: boolean,
): boolean {
  return link.activeWhen?.(route) ?? isRecordActive;
}

/**
 * Menus are edited content: a link that would run script opens nothing. The API returns the links in order, and
 * their `priority` is left out: the higher one is first there, while the storefront's own items go the other way.
 */
export function convertToExtendedMenuLink(item: MenuLinkType, isCatalogItem?: boolean): ExtendedMenuLinkType {
  return {
    isCatalogItem,
    title: item.title,
    route: isSafeLinkUrl(item.url) ? item.url : undefined,
    children: item.childItems?.map((child) => convertToExtendedMenuLink(child, isCatalogItem)),
  };
}

export function categoryToExtendedMenuLink(category: Category, isCatalogItem?: boolean): ExtendedMenuLinkType {
  return {
    isCatalogItem,
    id: category.id,
    title: category.name,
    route: getCategoryRoute(category),
    children: category.childCategories?.map((child) => categoryToExtendedMenuLink(child, isCatalogItem)),
    priority: category.priority,
  };
}

/**
 * Returns a deep copy; the input keeps its i18n keys. Translating in place would both destroy the key
 * a later locale switch needs and keep object identity, so a component holding a link as a prop never
 * re-renders when a module's locale bundle merges after the first render (VCST-5681).
 */
export function getTranslatedMenuLink(menuLink: ExtendedMenuLinkType, i18n = globals.i18n): ExtendedMenuLinkType {
  // Children are copied by the recursion below, so they are kept out of the deep clone.
  const { children, ...rest } = menuLink;
  const translated: ExtendedMenuLinkType = cloneDeep(rest);

  if (menuLink.title) {
    translated.title = i18n?.global.t(menuLink.title);
  }

  if (children) {
    translated.children = children.map((child) => getTranslatedMenuLink(child, i18n));
  }

  return translated;
}
