import { computed } from "vue";
import { useNavigations } from "@/core/composables/useNavigations";
import { getTranslatedMenuLink } from "@/core/utilities/menu";
import { useUser } from "@/shared/account/composables/useUser";
import type { ExtendedMenuLinkType } from "@/core/types";

export type AccountMenuSectionType = { id: string; title?: string; priority: number; children: ExtendedMenuLinkType[] };

/**
 * The account's sections, which the account sidebar and the header's account menu both read: the built-in ones and
 * any a module registers, each under its own visibility rule, ordered by priority.
 */
export function useAccountMenuSections() {
  const { isCorporateMember } = useUser();
  const {
    desktopPurchasingMenuItems,
    desktopMarketingMenuItems,
    desktopUserMenuItems,
    desktopCorporateMenuItems,
    registeredAccountSections,
  } = useNavigations();

  // Addresses live under the User section only for personal accounts; corporate members manage them
  // under Company info instead.
  function canShowUserItem(item: ExtendedMenuLinkType) {
    return !(item.id === "addresses" && isCorporateMember.value);
  }

  const sections = computed<AccountMenuSectionType[]>(() => {
    const result: AccountMenuSectionType[] = [];

    const purchasing = desktopPurchasingMenuItems.value;
    if (purchasing) {
      result.push({
        id: "purchasing",
        title: purchasing.title,
        priority: purchasing.priority ?? 10,
        children: purchasing.children ?? [],
      });
    }

    const marketing = desktopMarketingMenuItems.value;
    if (marketing?.children?.length) {
      result.push({
        id: "marketing",
        title: marketing.title,
        priority: marketing.priority ?? 20,
        children: marketing.children,
      });
    }

    if (isCorporateMember.value) {
      const corporate = desktopCorporateMenuItems.value;
      if (corporate) {
        result.push({
          id: "corporate",
          title: corporate.title,
          priority: corporate.priority ?? 30,
          children: corporate.children ?? [],
        });
      }
    }

    const user = desktopUserMenuItems.value;
    if (user) {
      result.push({
        id: "user",
        title: user.title,
        priority: user.priority ?? 40,
        children: (user.children ?? []).filter(canShowUserItem),
      });
    }

    for (const section of registeredAccountSections.value) {
      if (section.isVisible && !section.isVisible.value) {
        continue;
      }
      const translated = getTranslatedMenuLink({
        title: section.title,
        icon: section.icon,
        children: section.children,
      });
      result.push({
        id: section.id,
        title: translated.title,
        priority: section.priority ?? 100,
        children: translated.children ?? [],
      });
    }

    return result.sort((a, b) => a.priority - b.priority);
  });

  return { sections };
}
