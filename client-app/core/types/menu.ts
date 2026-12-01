import type { ComputedRef } from "vue";
import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from "vue-router";

// A whole account section registered by a module (e.g. the Sales Rep hub). Rendered on desktop as a VcWidget in the
// sidebar and a group in the header's account menu, priority-ordered among the built-in sections; on mobile as a
// drill-down.
export type AccountNavigationSectionType = {
  id: string;
  title: string;
  icon?: string;
  // Ordering weight — DESKTOP ONLY (useAccountMenuSections sorts by it). Ignored on mobile, where
  // registered sections are prepended in registration order (main-menu.vue); priority-aware mobile
  // is deferred to the mobile-menu redesign.
  priority?: number;
  children: ExtendedMenuLinkType[];
  // Reactive gate; a section without it is always shown.
  isVisible?: ComputedRef<boolean>;
};

export type MenuType = {
  header: {
    desktop: {
      main: ExtendedMenuLinkType[];
      purchasing: ExtendedMenuLinkType;
      marketing: ExtendedMenuLinkType;
      user: ExtendedMenuLinkType;
      corporate: ExtendedMenuLinkType;
    };
    mobile: {
      main: ExtendedMenuLinkType[];
      purchasing: ExtendedMenuLinkType;
      marketing: ExtendedMenuLinkType;
      user: ExtendedMenuLinkType;
      corporate: ExtendedMenuLinkType;
    };
  };
  footer: ExtendedMenuLinkType[];
};

export type MobileMenuSectionType = Exclude<keyof MenuType["header"]["mobile"], "main">;
export type DesktopMenuSectionType = Exclude<keyof MenuType["header"]["desktop"], "main">;

export type MenuSecionType = MobileMenuSectionType | DesktopMenuSectionType;

export type ExtendedMenuLinkType = {
  id?: string;
  title?: string;
  icon?: string;
  route?: RouteLocationRaw;
  children?: ExtendedMenuLinkType[];
  priority?: number;
  isCatalogItem?: boolean;
  dataTestId?: string;
  // Overrides the active state in the account sidebar, the header's account menu and the mobile menu for a link that
  // owns pages beyond its route record (siblings, a rule on the query): vue-router matches by record. Without it the
  // record match stands.
  activeWhen?: (route: RouteLocationNormalizedLoaded) => boolean;
};

export type MarkedMenuLinkType = ExtendedMenuLinkType & {
  isActive?: boolean;
  type?: "pinned" | "category";
  children?: MarkedMenuLinkType[];
};
