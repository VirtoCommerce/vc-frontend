import { defineAsyncComponent } from "vue";
import type { ExtensionRegistryStateType } from "@/shared/common/types/extensionRegistry";

export const initialExtensionRegistry: ExtensionRegistryStateType = {
  headerMenu: {
    cart: {
      component: defineAsyncComponent(
        () => import("@/shared/layout/components/header/_internal/link-components/link-cart.vue"),
      ),
    },
    organizations: {
      component: defineAsyncComponent(
        () => import("@/shared/layout/components/header/_internal/organization-switcher.vue"),
      ),
    },
    preferences: {
      component: defineAsyncComponent(() => import("@/shared/layout/components/header/_internal/preferences-menu.vue")),
    },
    account: {
      component: defineAsyncComponent(() => import("@/shared/layout/components/header/_internal/account-menu.vue")),
    },
  },
  mobileMenu: {
    cart: {
      component: defineAsyncComponent(
        () => import("@/shared/layout/components/header/_internal/mobile-menu/link-components/link-cart.vue"),
      ),
    },
    orders: {
      component: defineAsyncComponent(
        () => import("@/shared/layout/components/header/_internal/mobile-menu/link-components/link-orders.vue"),
      ),
    },
  },
  accountMenu: {
    orders: {
      component: defineAsyncComponent(
        () => import("@/shared/account/components/account-navigation-link-components/link-orders.vue"),
      ),
    },
    lists: {
      component: defineAsyncComponent(
        () => import("@/shared/account/components/account-navigation-link-components/link-lists.vue"),
      ),
    },
  },
  mobileHeader: {},
  topHeaderStatus: {},
  productCard: {},
  productPage: {},
  productActions: {},
  paymentPage: {},
  orderPaymentPage: {},
  orderDetails: {},
  orderListItem: {},
  cartPayment: {},
  cartLineItem: {},
  orderLineItem: {},
  checkoutReview: {},
  sharedList: {},
  checkout: {},
  addCardForm: {},
  identityProviders: {},
  signInMethods: {},
  pageBuilderSection: {},
  accountSecurity: {},
  companyInfo: {},
  addCardForm: {},
};
