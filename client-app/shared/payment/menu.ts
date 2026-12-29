import { getCardPaymentMethods } from "@/core/api/graphql/payment";
import { useNavigations } from "@/core/composables";
import { Logger } from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { useUser } from "@/shared/account/composables";
import type { MenuType } from "@/core/types";
import type { DeepPartial } from "utility-types";

const PAYMENT_METHODS_LINK_ID = "payment-methods";

function paymentMethodsLink(title: string) {
  return {
    id: PAYMENT_METHODS_LINK_ID,
    route: { name: ROUTES.PAYMENT_METHODS.NAME },
    title,
    icon: "credit-card",
    priority: 22,
  };
}

const menuItems: DeepPartial<MenuType> = {
  header: {
    desktop: { user: { children: [paymentMethodsLink("shared.account.navigation.links.payment_methods")] } },
    mobile: { user: { children: [paymentMethodsLink("shared.layout.header.mobile.account_menu.payment_methods")] } },
  },
};

/**
 * Adds "Payment methods" to the account menu when the store has a payment method that saves cards. A store without one
 * would lead the shopper to a page with no cards and no form to add one.
 */
export async function initPaymentMethodsMenu(): Promise<void> {
  const { isAuthenticated } = useUser();
  if (!isAuthenticated.value) {
    return;
  }

  try {
    const cardMethods = await getCardPaymentMethods({ suppressErrorNotifications: true });
    if (cardMethods?.length) {
      useNavigations().mergeMenuSchema(menuItems);
    }
  } catch (e) {
    Logger.warn(`${initPaymentMethodsMenu.name}: the store's card payment methods could not be loaded`, e);
  }
}
