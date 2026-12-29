import type {
  CartType,
  ConfigurationSectionInput,
  CustomerOrderType,
  Product,
  SharingSettingType,
} from "@/core/api/graphql/types";
import type { ExtendedMenuLinkType, PreparedLineItemType } from "@/core/types";
import type { SignInMethodContributionType } from "@/shared/account/types";
import type { IPaymentMethodParameters } from "@/shared/payment/components/types";
import type { Component, MaybeRefOrGetter } from "vue";

/** What a menu link entry contributes to the link the host draws: a count, shown as a badge. */
export type MenuCountContributionType = { count?: MaybeRefOrGetter<number> };

/**
 * What the host passes to each `productActions` entry. The host may put a layout class on the
 * entry's root, so render a single root element.
 */
export type ProductActionPropsType = {
  product: Product;
  /** The product page's current configurator selection. Absent on cards. */
  configurationSections?: ConfigurationSectionInput[];
};

/** The plugin renders its own markup in place of the host's. */
type ReplaceEntryType<
  Props = never,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Condition extends (parameter: any) => boolean = never,
> = {
  component: Component;
  condition?: Condition;
  props?: Props;
};

/**
 * The host keeps its own markup and the plugin contributes only what it binds into it.
 * `use()` runs in the extension point's setup and is disposed with it, so it may fetch.
 */
type DecorateEntryType<
  Contributed = never,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Condition extends (parameter: any) => boolean = never,
> = {
  component?: never;
  condition?: Condition;
  // Excess-property checking is lenient against a union — without this, `props` would be
  // accepted here because the replace branch has it, and then silently ignored.
  props?: never;
  use: () => Contributed;
};

/**
 * A category gets decorate mode only by declaring a `Contributed` shape, which it may do once its
 * host consumer renders a fallback slot. Leaving it at `never` makes a component-less entry there
 * a compile error rather than a silent no-op.
 */
type ExtensionEntryType<
  Props = never,
  Contributed = never,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Condition extends (parameter: any) => boolean = never,
> = [Contributed] extends [never]
  ? ReplaceEntryType<Props, Condition>
  : ReplaceEntryType<Props, Condition> | DecorateEntryType<Contributed, Condition>;

/**
 * Here we define the extension categories and the extension entries for each category.
 * ExtensionEntryType<Props, Contributed, Condition> defines the entry for a given category.
 */
export type ExtensionCategoryMapType = {
  headerMenu: ExtensionEntryType<{ item: ExtendedMenuLinkType }, MenuCountContributionType>;
  mobileMenu: ExtensionEntryType<{ item: ExtendedMenuLinkType }, MenuCountContributionType>;
  /**
   * A row of the account sidebar and of the header's account menu, named by the link's id. Render one link, a
   * `VcMenuItem` with `to`: the header puts the rows in a `role="menu"` list and closes on a click on a link. The header
   * shows its plain row for `orders` and `lists`, whatever is registered under them.
   */
  accountMenu: ExtensionEntryType<{ item: ExtendedMenuLinkType }>;
  mobileHeader: ExtensionEntryType;
  topHeaderStatus: ExtensionEntryType;
  productCard: ExtensionEntryType<
    { product?: Product; isTextShown?: boolean; lazy?: boolean },
    never,
    (product: Product) => boolean
  >;
  productPage: ExtensionEntryType<{ product?: Product }, never, (product: Product) => boolean>;
  /** The icon buttons beside "Add to list" on the catalog card, the related-product card and the product page. */
  productActions: ExtensionEntryType<Partial<ProductActionPropsType>, never, (product: Product) => boolean>;
  paymentPage: ExtensionEntryType<
    { order: CustomerOrderType; paymentTypeName: string },
    never,
    ({ order, paymentTypeName }: { order: CustomerOrderType; paymentTypeName: string }) => boolean
  >;
  orderPaymentPage: ExtensionEntryType<
    { order: CustomerOrderType; paymentTypeName: string },
    never,
    ({ order, paymentTypeName }: { order: CustomerOrderType; paymentTypeName: string }) => boolean
  >;
  /** The cart-stage payment step (`shared/payment/components/payment.vue`). */
  cartPayment: ExtensionEntryType<
    IPaymentMethodParameters,
    never,
    ({ paymentTypeName }: { paymentTypeName: string }) => boolean
  >;
  /**
   * The add-card form on the account's payment methods page (`pages/account/payment-methods.vue`), per payment method that
   * can save cards; registered under the payment method's code. The component emits `added` when the card is saved.
   */
  addCardForm: ExtensionEntryType<
    { paymentMethodCode: string; setDefault: boolean },
    never,
    (paymentMethodCode: string) => boolean
  >;
  /**
   * On each cart line item (`shared/cart/components/cart-line-items.vue`): `details` under the line, `actions` next to
   * "Save for later" (`icons` when the line shows its actions as icons, `disabled` while the cart can't be changed).
   * A provider decides from the line whether it has anything to show.
   */
  cartLineItem: ExtensionEntryType<
    { lineItem: PreparedLineItemType; readonly?: boolean; disabled?: boolean; icons?: boolean },
    never,
    (lineItem: PreparedLineItemType) => boolean
  >;
  /**
   * On each line of a placed order (`shared/account/components/order-line-items.vue` with `orderId`): `details` under
   * the line, as `cartLineItem.details` in the cart. A provider decides from the line whether it has anything to show.
   */
  orderLineItem: ExtensionEntryType<
    { lineItem: PreparedLineItemType; orderId: string },
    never,
    (lineItem: PreparedLineItemType) => boolean
  >;
  /**
   * Before placing the order: on the multi-step checkout's review step, above the order summary
   * (`pages/checkout/review.vue`), and on single-page checkout below the billing section (`pages/cart.vue`).
   */
  checkoutReview: ExtensionEntryType<{ cart?: CartType }, never, (cart?: CartType) => boolean>;
  /** The order details page. A provider decides from the order whether it has anything to offer. */
  orderDetails: ExtensionEntryType<{ order?: CustomerOrderType }, never, (order?: CustomerOrderType) => boolean>;
  /**
   * Next to the order number in Order history (`shared/account/components/orders/orders-table.vue` and the mobile
   * `order-card.vue`). A provider decides from the order whether it has anything to show.
   */
  orderListItem: ExtensionEntryType<{ order: CustomerOrderType }, never, (order: CustomerOrderType) => boolean>;
  /** The publicly reachable shared-list page. A provider decides from the sharing setting whether it has anything to say. */
  sharedList: ExtensionEntryType<
    { sharingSetting?: SharingSettingType },
    never,
    (sharingSetting?: SharingSettingType) => boolean
  >;
  /** The cart and checkout review steps. A provider decides on its own state whether it takes over. */
  checkout: ExtensionEntryType<never, never, () => boolean>;
  /** The sign-in buttons, keyed by the authentication type. */
  identityProviders: ExtensionEntryType;
  /** The account security page, keyed by the sign-in method name. */
  signInMethods: DecorateEntryType<SignInMethodContributionType>;
  /** Keyed by the type stored in page and template content. A late registration re-renders the pages showing it. */
  pageBuilderSection: ExtensionEntryType;
  /** Widgets on Account › Security, below the sign-in methods. */
  accountSecurity: ExtensionEntryType<Record<string, unknown>, never, () => boolean>;
  /** Widgets on Company › Info, between the company name and the addresses. */
  companyInfo: ExtensionEntryType<Record<string, unknown>, never, () => boolean>;
  /**
   * The add-card form on the account's payment methods page (`pages/account/payment-methods.vue`), per payment method that
   * can save cards; registered under the payment method's code. The component emits `added` when the card is saved.
   */
  addCardForm: ExtensionEntryType<
    { paymentMethodCode: string; setDefault: boolean },
    never,
    (paymentMethodCode: string) => boolean
  >;
};

/** The parameter a category's `condition` accepts. */
export type ConditionParamType<C extends keyof ExtensionCategoryMapType> =
  NonNullable<ExtensionCategoryMapType[C]["condition"]> extends (parameter: infer P) => boolean ? P : unknown;

/** What a category's `use()` returns; never when it has no decorate mode. */
type DecorateMemberType<C extends keyof ExtensionCategoryMapType> = Extract<
  ExtensionCategoryMapType[C],
  { use: unknown }
>;

export type ContributionType<C extends keyof ExtensionCategoryMapType> = [DecorateMemberType<C>] extends [never]
  ? never
  : DecorateMemberType<C> extends { use: () => infer R }
    ? R
    : never;

/** A category's replace-mode entry: the only shape `register()` accepts. */
export type ReplaceEntryOfType<C extends keyof ExtensionCategoryMapType> = Extract<
  ExtensionCategoryMapType[C],
  { component: Component }
>;

/** The props a replace-mode entry may carry. */
export type ReplacePropsType<C extends keyof ExtensionCategoryMapType> = ReplaceEntryOfType<C>["props"];

/**
 * The categories that declared a contributed shape, i.e. the ones whose host consumer renders a
 * fallback slot to receive it. `registerContribution()` accepts nothing else, so a helper that
 * widens its category argument to `ExtensionCategoryType` fails on the argument rather than
 * slipping a component-less entry into a category that would silently discard it.
 */
export type DecorateCapableCategoryType = {
  [C in keyof ExtensionCategoryMapType]: [ContributionType<C>] extends [never] ? never : C;
}[keyof ExtensionCategoryMapType];

/** A category's decorate-mode entry: the only shape `registerContribution()` accepts. */
export type ContributionEntryOfType<C extends DecorateCapableCategoryType> = DecorateMemberType<C>;
