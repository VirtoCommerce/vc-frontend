/**
 * `@vc-frontend/core` — the curated PUBLIC surface a Module Federation plugin may
 * import from the host. A facade: re-exports host code, nothing moves.
 * Publish-from-source: plugins consume TYPES only (compiled contract/index.d.ts); the
 * host provides the live instance at runtime via the MF shared singleton.
 * Keep it SMALL and additive — removing/renaming an export breaks every plugin.
 */

/**
 * Registers every `Vc*` component globally: `app.use(uiKit)`. Needed by any app instance that
 * renders `OrderStatus`, which resolves `VcChip` / `VcIcon` / `VcTooltip` globally.
 *
 * Inert until the package grows a runtime entry: the root export is types-only, so
 * `@vc-frontend/core` does not resolve at runtime outside the MF shared scope, and inside the
 * host `app.use(uiKit)` has already run at boot.
 */
export { uiKit } from "@/ui-kit";

// Curated components for explicit imports, so a plugin can name what it uses.
export { VcWidget } from "@/ui-kit/components";
export {
  VcAlert,
  VcButton,
  VcCalendar,
  VcChip,
  VcDialog,
  VcDialogContent,
  VcDialogFooter,
  VcDialogHeader,
  VcDropdownMenu,
  VcEmptyView,
  VcInput,
  VcLineItems,
  VcList,
  VcListItem,
  VcLoaderOverlay,
  VcMenuItem,
  VcPopover,
  VcProductActions,
  VcProductActionsButton,
  VcProductPrice,
  VcProductTitle,
  VcRating,
  VcSelect,
  VcShape,
  VcTabSwitch,
  VcTextarea,
  VcTypography,
  VcVariantPicker,
  VcVariantPickerGroup,
} from "@/ui-kit/components/molecules";
// `VcImage` builds thumbnail URLs only when the app passes `image.thumbnails` to
// `app.use(uiKit, options)`; without it (a plugin's own dev server or specs) it shows `src` as is.
export {
  VcBadge,
  VcBreadcrumbs,
  VcCheckbox,
  VcCheckboxGroup,
  VcContainer,
  VcIcon,
  VcImage,
  VcInputDetails,
  VcLabel,
  VcLink,
  VcLoader,
  VcMarkdownRender,
  VcPriceDisplay,
  VcRadioButton,
  VcTooltip,
} from "@/ui-kit/components/atoms";
export {
  VcAddToCart,
  VcDatePicker,
  VcDateRangePicker,
  VcModal,
  VcPagination,
  VcTable,
  VcTableColumn,
  VcWidgetSkeleton,
} from "@/ui-kit/components/organisms";
export { VcLayout } from "@/ui-kit/components/templates";

/**
 * Themed order-status chip. Its status -> colour/icon mapping comes from the THEME's
 * `orders_statuses` (config/settings_data.json, reached as `themeContext.settings`) — not from
 * the store settings the backend returns, which land on `themeContext.storeSettings`. There is
 * no query that serves it, so a plugin rendering its own chip would drift from the host on a
 * theme it cannot read. Props are contract: renaming or removing one is a breaking change.
 *
 * Renders only inside the host: `useThemeContext`'s getter throws "Theme context is missing."
 * until `setThemeContext` has run, which happens at boot in `app-runner.ts`. That is also why
 * it cannot be rendered from a plugin's own process — a remote always runs inside the host,
 * and the root export is types-only outside the MF shared scope.
 */
export { default as OrderStatus } from "@/shared/account/components/order-status.vue";
/**
 * The stock chip the host's product cards and pages show: digital, in stock (with the quantity) or out of stock.
 * Props are contract.
 */
export { default as InStock } from "@/shared/catalog/components/in-stock.vue";

// Extension registry — backed by @vueuse createGlobalState (hence @vueuse is shared).
export { useExtensionRegistry } from "@/shared/common/composables/extensionRegistry/useExtensionRegistry";
// The registration keys the host matches against.
export { EXTENSION_CATEGORIES, EXTENSION_NAMES } from "@/shared/common/constants/extensionPointsNames";
// What the host passes to a `productActions` entry, and the count a `headerMenu` or `mobileMenu` entry contributes.
export type { MenuCountContributionType, ProductActionPropsType } from "@/shared/common/types/extensionRegistryMap";
// The custom section kit: tags and behaviors a Site Builder section template may use.
export {
  registerCustomSectionBehavior,
  registerCustomSectionTag,
  unregisterCustomSectionBehavior,
  unregisterCustomSectionTag,
} from "@/shared/static-content/custom-sections/kit/registry";
export { defineBehavior } from "@/shared/static-content/custom-sections/behaviors/define-behavior";
export type { IBehaviorContext } from "@/shared/static-content/custom-sections/behaviors/define-behavior";
export type {
  CustomSectionDirectiveType,
  CustomSectionValueType,
  ICustomSectionBehavior,
  ICustomSectionField,
  ICustomSectionTag,
} from "@/shared/static-content/custom-sections/types";
// Declared contributions (`@vc-frontend/core/manifest`).
export type { SlotContextMapType, SlotIdType } from "@/shared/common/types/slotContext";
export { usePluginsStatus } from "@/core/federation/contributions/status";
export type { IPluginStatusType, PluginStateType } from "@/core/federation/contributions/status";
export type {
  ComparableConditionType,
  ConditionNodeType,
  ConditionScalarType,
  ConditionType,
  FieldBuilderType,
  GlobalConditionType,
  HostRouteNameType,
  IAccountMenuContributionType,
  IHeaderMenuContributionType,
  IMenuLinkContributionType,
  IPluginContributionsType,
  IPluginManifestConfigType,
  IRouteContributionType,
  ISiteBuilderSectionContributionType,
  ISiteBuilderSectionFieldType,
  ISiteBuilderSectionSchemaType,
  ISlotContributionType,
  MenuContributionType,
  MenuDeclarationType,
  MenuLinkDeclarationType,
  RouteDeclarationType,
  SiteBuilderSectionDeclarationType,
  SiteBuilderSectionKindType,
  SlotConditionType,
  SlotDeclarationType,
  SlotPolicyType,
} from "@/core/federation/contributions/types";

// GraphQL / Apollo — same client, cache and auth link as the host.
export { apolloClient, graphqlClient } from "@/core/api/graphql/client";
export { registerCacheTypePolicies } from "@/core/api/graphql/config/registerCacheTypePolicies";
// Opts one operation out of the host's global error toast, for a read that names its own failure inline.
export { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
// The query a `useQuery` result answers, for a `server-filter` VcSelect's `answered-query`.
export { useAnsweredQuery } from "@/core/api/graphql/composables/useAnsweredQuery";

// Composables. Subpath imports, not barrels — a barrel re-exports the whole module
// graph and turns the contract's type graph (and Rollup's chunk graph) circular.
export { useModuleSettings } from "@/core/composables/useModuleSettings";
export { useNavigations } from "@/core/composables/useNavigations";
export { useBreadcrumbs } from "@/core/composables/useBreadcrumbs";
export { usePageHead } from "@/core/composables/usePageHead";
// A query-string parameter as a writable ref, so a plugin's selection survives a reload and
// back/forward. Each write pushes a history entry; `updateMethod: "replace"` overwrites it instead.
export { useRouteQueryParam } from "@/core/composables/useRouteQueryParam";
export { useUser } from "@/shared/account/composables/useUser";
// The cart the header counts: an add through it updates the header, and `cart.id` names the cart.
export { useShortCart } from "@/shared/cart/composables/useCart";
// The cart the cart and checkout pages show, read-only: its lines and payment methods, and a refetch after a plugin's
// own mutation changed it.
export { useCurrentCart } from "@/shared/cart/composables/useCart";
// Whether an order is being placed, so a plugin's block on the checkout page locks its controls meanwhile.
export { useOrderPlacement } from "@/shared/checkout/composables/useCheckout";
// The line the product page's add to cart changes for a configurable product, once its configuration is in the cart.
export { useConfigurableLineItemId } from "@/shared/catalog/composables/useConfigurableLineItemId";
// A cart or order line in the shape the host's line lists (`VcLineItems`) render.
export { prepareLineItem } from "@/core/utilities/line-items";
export type { PreparedLineItemType } from "@/core/types";
// A configured line's chosen options, listed the way the host's cart and order lines show them.
export { default as ConfigurationItems } from "@/shared/common/components/configuration-items.vue";
// The host's add-to-cart bookkeeping, so a plugin's own add to cart reports what the host's buttons do: the
// analytics event, and the recommendations' historical event.
export { useAnalyticsUtils } from "@/core/composables/useAnalyticsUtils";
export { useHistoricalEvents } from "@/core/composables/useHistoricalEvents";
// Product properties grouped and formatted as the product page shows them: hidden ones out, multivalues joined.
export { getPropertiesGroupedByName } from "@/core/utilities/properties";
// The quantity rules the host's add-to-cart controls validate with: min, max, pack size, available stock.
export { useQuantityValidationSchema } from "@/ui-kit/composables";
// A URL parameter a plugin owns preselects the product page's configuration.
export { registerProductConfigurationSource } from "@/shared/catalog/composables/useProductConfigurationSources";
export type { ProductConfigurationSourceType } from "@/shared/catalog/composables/useProductConfigurationSources";
export type { ConfigurationSectionInput } from "@/core/api/graphql/types";
export { useModal } from "@/shared/modal/composables/useModal";
export { useNotifications } from "@/shared/notification/composables/useNotifications";
// How long the host keeps a notification it shows for a few seconds, for a plugin's own notifications.
export { DEFAULT_NOTIFICATION_DURATION } from "@/core/constants/notifications";
export { useWishlistSharingScopes } from "@/shared/wishlists/composables/useWishlistSharingScopes";
// Blocks Place order until a plugin's own condition holds (a terms checkbox it renders, a required choice). Every
// registered guard must allow the order; unregister the guard when the plugin's block leaves the page.
export { useCheckoutGuards } from "@/shared/checkout/composables/useCheckoutGuards";
export type { CheckoutGuardType } from "@/shared/checkout/composables/useCheckoutGuards";
// What the sharing modal hands a scope's `onSaved`, and the shape a scope's element must expose
// for the modal to read it.
export type {
  IWishlistSharingScopeControlsType,
  IWishlistSharingScopeExposeType,
  WishlistSharingScopePayloadType,
  WishlistSharingScopeSavedContextType,
} from "@/shared/wishlists/composables/useWishlistSharingScopes";
export { useThemeContext } from "@/core/composables/useThemeContext";
export { useAnalytics } from "@/core/composables/useAnalytics";
export { useErrorsTranslator } from "@/core/composables/useErrorsTranslator";
export { useAuth } from "@/core/composables/useAuth";
export { useSignMeIn } from "@/shared/account/composables/useSignMeIn";
export { default as IdentityProvider } from "@/shared/sign-in/components/identity-provider.vue";
// The host's step for an emailed code: the input, its errors and the resend countdown. Frozen: its props, events and
// the exposed `reset()` are contract.
export { default as SignInCodeForm } from "@/shared/sign-in/components/sign-in-code-form.vue";
export type { SignInMethodContributionType } from "@/shared/account/types";
export type { IdentityErrorType, SignInKeyType } from "@/core/api/graphql/types";

export { Logger } from "@/core/utilities";
export { getProductRoute } from "@/core/utilities/product";
// Whether a menu link is the current page's: the link's own `activeWhen` rule, else vue-router's record match. A
// plugin that draws its own account-menu link (an `accountMenu` replacement) highlights it the way the host's rail does.
export { isMenuLinkActive } from "@/core/utilities/menu";
// A date-only bound ("YYYY-MM-DD") to the instant a filter needs: local midnight, or the last
// millisecond of that day. A plugin filtering by date has to land on the host's boundaries, not its own.
export { toEndDateFilterValue, toLocalDateOnly, toStartDateFilterValue } from "@/core/utilities/date";
// A plugin's messages must re-merge on every locale switch, not just at init: the host re-runs
// every registered loader when the language changes. Merge the way the host does — read the
// existing messages and `setLocaleMessage(locale, merge({}, existing, yours))`; vue-i18n's
// `mergeLocaleMessage` mutates the stored object in place.
export { registerLocaleLoader } from "@/core/locale-loaders";
export type { LocaleLoaderType } from "@/core/locale-loaders";

// Host route names a plugin mounts its own routes under (`router.addRoute(ROUTES.COMPANY.NAME, …)`)
// or links to. Vue Router throws on an unknown parent, so these names are contract: without this
// export a plugin hard-codes "Company"/"Account" and a host rename breaks it with every gate green.
// Exporting the whole map is deliberate — it puts every route name a plugin could reach for under
// the contract, so a rename shows up as a contract diff (a minor on 0.x) instead of a silent break.
export { ROUTES } from "@/router/routes/constants";
// The query-string names host pages read (`q` is the search phrase), for a plugin linking to a host page with a query.
// Contract for the same reason as `ROUTES`: a rename shows up as a contract diff instead of a link that stops working.
export { QueryParamName } from "@/core/enums/query-param-name.enum";

// Order rendering, so a plugin's order page shows an order the way the host's own does.
// `useOrderView` is the host's order view-model (gift vs regular items, per-currency groups,
// BOPIS); the components are the ones the host's order details page composes. Direct .vue paths,
// not the shared/* barrels - same reason as the composables above.
export { useOrderView } from "@/shared/account/composables/useOrderView";
export { default as OrderLineItems } from "@/shared/account/components/order-line-items.vue";
export { default as AcceptedGifts } from "@/shared/checkout/components/accepted-gifts.vue";
export { default as OrderCommentSection } from "@/shared/checkout/components/order-comment-section.vue";
export { default as OrderSummary } from "@/shared/checkout/components/order-summary.vue";
export { default as AddressInfo } from "@/shared/common/components/address-info.vue";
export { default as VendorName } from "@/shared/common/components/vendor-name.vue";

// The orders `filter` expression the host builds from its filter panel model, and the facet name
// the status chips read - a plugin listing orders has to speak the same filter grammar. Named for
// orders here: `getFilterExpression` is the host's generic filter joiner in @/core/utilities.
export { getFilterExpression as getOrdersFilterExpression } from "@/shared/account/composables/useUserOrdersFilter";
export type { OrdersFilterDataType } from "@/shared/account/types";

// Sales report (VCST-6650): the panel renders monthly sales and AOV from figures the caller fetches; the plan says
// which month windows to fetch them for, `useReportingData` keeps each response with the plan it was fetched for.
export {
  buildReportingPlan,
  buildReportingVariables,
  isReportingPeriod,
  REPORTING_DEFAULT_PERIOD,
  REPORTING_MONTH_SLOTS,
  REPORTING_PERIODS,
  ReportingPanel,
  toReportingData,
  useReportingData,
  useReportingPlan,
} from "@/shared/reporting";
export type {
  ReportingDataType,
  ReportingMonthSlotType,
  ReportingPeriodTotalsType,
  ReportingPeriodType,
  ReportingPlanType,
  ReportingRawMonthType,
  ReportingSettledType,
  ReportingStatisticsType,
  ReportingVariablesType,
} from "@/shared/reporting";
export { STATUS_ORDERS_FACET_NAME } from "@/core/constants/orders";

// Saved cards: the shopper's stored payment methods and the card form, so a payment method that saves cards (a
// plugin's own, or one a plugin needs a saved card for) lists, labels and adds them the way the host's pages do.
// `useCardSavingRequirement` says whether the checkout's card must be saved and with which consent. The two
// components are frozen: their props and events are contract.
export { useSavedPaymentMethods } from "@/shared/payment/composables/useSavedPaymentMethods";
export { useCardSavingRequirement } from "@/shared/payment/composables/useCardSavingRequirement";
export { savedCardExpiry, savedCardLabel } from "@/shared/payment/utils/saved-card-label";
export { addSavedPaymentMethod } from "@/core/api/graphql/payment/mutations/addSavedPaymentMethod";
export { authorizePayment } from "@/core/api/graphql/payment/mutations/authorizePayment";
export { initializePayment } from "@/core/api/graphql/payment/mutations/initializePayment";
export { default as BankCardForm } from "@/shared/payment/components/bank-card-form.vue";
export { default as SavedCardPicker } from "@/shared/payment/components/saved-card-picker.vue";
export type { BankCardType } from "@/shared/payment/types";

// The promotion coupon card of the host's "Promotion coupons" page, so a plugin lists coupons the way the
// host does. Props and the `after-description` slot are contract.
export { default as CouponItem } from "@/shared/account/components/coupon-item.vue";
export { default as CouponItemSkeleton } from "@/shared/account/components/coupon-item-skeleton.vue";

// Saved cards: the shopper's stored payment methods and the card form, so a payment method that saves cards (a
// plugin's own, or one a plugin needs a saved card for) lists, labels and adds them the way the host's pages do.
// `useCardSavingRequirement` says whether the checkout's card must be saved and with which consent. The two
// components are frozen: their props and events are contract.
export { useSavedPaymentMethods } from "@/shared/payment/composables/useSavedPaymentMethods";
export { useCardSavingRequirement } from "@/shared/payment/composables/useCardSavingRequirement";
export { savedCardExpiry, savedCardLabel } from "@/shared/payment/utils/saved-card-label";
export { addSavedPaymentMethod } from "@/core/api/graphql/payment/mutations/addSavedPaymentMethod";
export { authorizePayment } from "@/core/api/graphql/payment/mutations/authorizePayment";
export { initializePayment } from "@/core/api/graphql/payment/mutations/initializePayment";
export { default as BankCardForm } from "@/shared/payment/components/bank-card-form.vue";
export { default as SavedCardPicker } from "@/shared/payment/components/saved-card-picker.vue";
export type { BankCardType } from "@/shared/payment/types";

// Files. `useFetch` is the host's fetch with its auth interceptors, so a plugin can read a
// protected file URL as the signed-in user; `downloadFile` saves one through it.
export { useFetch } from "@/core/api/common/composables/useFetch";
export { downloadFile } from "@/shared/files/utils";
export { getFileSize } from "@/ui-kit/utilities";
// The date fields' own display format, so a plugin echoing a picked date shows it the way the field did.
export { formatDateLocale, tryParseDate } from "@/ui-kit/utilities";
// The host's breakpoint scale, for a plugin that switches layout in script (`useBreakpoints(BREAKPOINTS)`).
export { BREAKPOINTS } from "@/ui-kit/constants";
export { ContentType } from "@/core/enums/content-type.enum";

export { globals } from "@/core/globals";
export type { I18n } from "@/i18n";
export type { ILanguage } from "@/core/types";
export type { ExtendedMenuLinkType, MenuType } from "@/core/types";
// What a plugin template reads as `$cfg` / `$context` / `$permissions`: the host sets them as global
// properties of the app instance the plugin renders in.
export type { IThemeConfigSettings, IThemeContext } from "@/core/types";
export { PlatformPermissions, XApiPermissions } from "@/core/enums";
// Already load-bearing in the contract: useOrderView, OrderLineItems and OrderSummary all
// take one, and rollup names it only internally — so a plugin could pass an order but not
// declare the variable it passed.
export type { CustomerOrderType } from "@/core/api/graphql/types";
// What the host passes to a `productPage` entry and to a `checkoutReview` one, and a price as the API returns it.
export type { CartType, MoneyType, Product } from "@/core/api/graphql/types";
// Already reachable through the list-sharing types; exported so a plugin can name it.
export type { SharingTargetType } from "@/core/api/graphql/types";

// Dashboard layout engine (VCST-6078). A dashboard page owns a layout controller (`useLayout(scope)`), hands it
// to `<LayoutSurface>` and shapes its statistics queries from the same object (`useStatDataNeeds`); its blocks
// join drag-and-drop, hiding and persistence through `registerBlock(scope, block)` and render inside
// `<LayoutWidget>`. The Sales Rep Hub plugin runs its dashboards on this engine instead of carrying a copy.
// Direct file paths, not the `shared/dashboard` barrel (same reason as the composables above), and nothing
// from its `_internal/` folders: the surface and the widget are the two components whose look is the contract.
export { default as LayoutSurface } from "@/shared/dashboard/components/layout-surface.vue";
export { default as LayoutWidget } from "@/shared/dashboard/components/layout-widget.vue";
export { useLayout } from "@/shared/dashboard/composables/useLayout";
export { useBlockChrome } from "@/shared/dashboard/composables/useBlockChrome";
export { useStatDataNeeds } from "@/shared/dashboard/composables/useStatDataNeeds";
export { registerBlock, unregisterBlock } from "@/shared/dashboard/registry";
export { knownHiddenTabs, toggleTabRule, visibleTabRules } from "@/shared/dashboard/settings";
export { buildStatCards, statBlocks, statDataNeeds } from "@/shared/dashboard/stat-cards";
export {
  buildStatisticsWindows,
  formatSignedPercent,
  formatStatCount,
  formatStatMoney,
} from "@/shared/dashboard/statistics";
export { MIN_ROWS } from "@/shared/dashboard/constants";
export type { ILayoutBlockChromeType } from "@/shared/dashboard/composables/useBlockChrome";
export type {
  IStatCardDefType,
  StatCardDataType,
  StatNeedResultType,
  StatQueryStateType,
} from "@/shared/dashboard/stat-cards";
export type { SignedPercentType, StatisticsWindowsType } from "@/shared/dashboard/statistics";
export type {
  BlockSettingsType,
  BlockSettingType,
  BlockType,
  IStatBlock,
  IWidgetBlock,
  LayoutControllerType,
  LayoutRegionIdType,
  LayoutVisibilityType,
  MaxRowsSettingType,
  StatCardType,
  StatDataNeedsType,
} from "@/shared/dashboard/types";
import { version } from "./package.json";
/** Contract version, single-sourced from core-api/package.json (managed by build:core-types / bump:core). */
export const CORE_VERSION: string = version;
