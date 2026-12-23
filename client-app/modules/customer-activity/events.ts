import { round, sumBy } from "lodash-es";
import { useCurrency } from "@/core/composables/useCurrency";
import { globals } from "@/core/globals";
import { toCSV } from "@/core/utilities/common";
import { Logger } from "@/core/utilities/logger";
import { DEBUG_PREFIX } from "./constants";
import { lineItemToAnalyticsItem, productToAnalyticsItem } from "./items";
import type { ConfiguredPriceType } from "./items";
import type { Product, VariationType } from "@/core/api/graphql/types";
import type { AnalyticsEventNameType, IBasicAnalyticsEventMap, TrackerEventsType } from "@/core/types/analytics";

/** GA4's own names where they exist: `add_to_wishlist`, not `add_item_to_wish_list`. */
export type AnalyticsEventSnakeNameType =
  | "view_item_list"
  | "select_item"
  | "view_item"
  | "add_to_wishlist"
  | "add_to_cart"
  | "update_cart_item"
  | "remove_from_cart"
  | "view_cart"
  | "clear_cart"
  | "begin_checkout"
  | "add_shipping_info"
  | "add_payment_info"
  | "purchase"
  | "place_order"
  | "search"
  | "view_search_results"
  | "login"
  | "sign_up";

export type AnalyticsEventSenderType = (
  eventName: AnalyticsEventSnakeNameType,
  params?: Record<string, unknown>,
) => void;

/** The event each handler below sends for its bus event; `acceptExtraEvents` checks extra handlers against it. */
export const MAPPED_EVENT_NAMES: Record<keyof IBasicAnalyticsEventMap, AnalyticsEventSnakeNameType> & {
  [K in AnalyticsEventNameType]?: AnalyticsEventSnakeNameType;
} = {
  viewItemList: "view_item_list",
  selectItem: "select_item",
  viewItem: "view_item",
  addItemToWishList: "add_to_wishlist",
  addItemToCart: "add_to_cart",
  addItemsToCart: "add_to_cart",
  addBulkItemsToCart: "add_to_cart",
  updateCartItem: "update_cart_item",
  removeItemsFromCart: "remove_from_cart",
  viewCart: "view_cart",
  clearCart: "clear_cart",
  beginCheckout: "begin_checkout",
  addShippingInfo: "add_shipping_info",
  addPaymentInfo: "add_payment_info",
  purchase: "purchase",
  placeOrder: "place_order",
  search: "search",
  viewSearchResults: "view_search_results",
  login: "login",
  signUp: "sign_up",
};

/** The digits the backend keeps of a value. */
const VALUE_PRECISION = 4;

/** Nothing rather than a wrong sum when a price or a quantity is not known. */
function sumLines(lines: { price?: number; quantity?: number }[]): number | undefined {
  let total = 0;

  for (const { price, quantity } of lines) {
    if (price === undefined || quantity === undefined) {
      return undefined;
    }
    total += price * quantity;
  }

  return round(total, VALUE_PRECISION);
}

/** Every bus event, collected or not: an extra event under one of these names needs no handler of its own. */
export function createAnalyticsEvents(send: AnalyticsEventSenderType): TrackerEventsType {
  const { currencyCode } = globals;
  const { currentCurrency } = useCurrency();

  return {
    viewItemList(items, params) {
      const itemList = (items ?? []) as (Product | VariationType)[];
      const itemListId = params?.item_list_id;
      const itemListName = params?.item_list_name;
      const paramsCurrency = typeof params?.currency === "string" ? params.currency : undefined;
      const currency = paramsCurrency ?? currentCurrency.value?.code;

      const analyticsItems = itemList.map((product, index) =>
        productToAnalyticsItem(product, index, { itemListId, itemListName, currency }),
      );

      // GA4: event-level currency only when value is set; view_item_list has no value.
      const restParams: Record<string, unknown> = { ...params };
      delete restParams.currency;

      send(MAPPED_EVENT_NAMES.viewItemList, {
        ...restParams,
        items: analyticsItems,
        items_count: analyticsItems.length,
      });
    },

    selectItem(item, params) {
      const { index, ...restParams } = params ?? {};
      const analyticsItem =
        item && typeof item === "object" && "productId" in item
          ? {
              ...lineItemToAnalyticsItem(item, index),
              item_list_id: params?.item_list_id,
              item_list_name: params?.item_list_name,
            }
          : productToAnalyticsItem(item, index, {
              itemListId: params?.item_list_id,
              itemListName: params?.item_list_name,
              currency: currentCurrency.value?.code,
            });

      send(MAPPED_EVENT_NAMES.selectItem, {
        ...restParams,
        items: [analyticsItem],
      });
    },

    viewItem(item, params) {
      send(MAPPED_EVENT_NAMES.viewItem, {
        ...params,
        currency: currencyCode,
        value: item.price?.actual?.amount,
        items: [productToAnalyticsItem(item, undefined, { currency: currencyCode })],
      });
    },

    addItemToWishList(item, params) {
      send(MAPPED_EVENT_NAMES.addItemToWishList, {
        ...params,
        currency: currencyCode,
        value: item.price?.actual?.amount,
        items: [productToAnalyticsItem(item, undefined, { currency: currencyCode })],
      });
    },

    addItemToCart(item, quantity, params) {
      const { configuredPrice, ...eventParams } = (params ?? {}) as { configuredPrice?: ConfiguredPriceType } & Record<
        string,
        unknown
      >;

      const inputItem = productToAnalyticsItem(item, undefined, { configuredPrice });
      inputItem.quantity = quantity;

      send(MAPPED_EVENT_NAMES.addItemToCart, {
        ...eventParams,
        currency: currencyCode,
        value: sumLines([{ price: configuredPrice?.actual ?? item.price?.actual?.amount, quantity }]),
        items: [inputItem],
      });
    },

    addItemsToCart(items, params) {
      const inputItems = items.filter(Boolean).map((item) => productToAnalyticsItem(item));

      // Without a value: the bus event names the products, not how many of each.
      send(MAPPED_EVENT_NAMES.addItemsToCart, {
        ...params,
        currency: currencyCode,
        items: inputItems,
        items_count: inputItems.length,
      });
    },

    addBulkItemsToCart(items, params) {
      const inputItems = items.map((item, index) => ({
        index,
        item_id: item.sku,
        item_name: item.name,
        affiliation: item.vendor?.name,
        currency: item.salePrice?.currency?.code ?? item.listPrice?.currency?.code,
        discount: item.discountAmount?.amount,
        price: item.salePrice?.amount ?? item.listPrice?.amount,
        quantity: item.quantity,
      }));

      send(MAPPED_EVENT_NAMES.addBulkItemsToCart, {
        ...params,
        currency: currencyCode,
        value: sumLines(inputItems),
        items: inputItems,
        items_count: inputItems.length,
      });
    },

    updateCartItem(itemId, newQuantity, previousQuantity, params) {
      send(MAPPED_EVENT_NAMES.updateCartItem, {
        ...params,
        item_id: itemId,
        new_quantity: newQuantity,
        previous_quantity: previousQuantity,
      });
    },

    removeItemsFromCart(items, params) {
      const subtotal: number = sumBy(items, (item) => item.extendedPrice?.amount);
      const inputItems = items.map((item, index) => lineItemToAnalyticsItem(item, index));

      send(MAPPED_EVENT_NAMES.removeItemsFromCart, {
        ...params,
        currency: currencyCode,
        value: subtotal,
        items: inputItems,
        items_count: inputItems.length,
      });
    },

    viewCart(cart, params) {
      send(MAPPED_EVENT_NAMES.viewCart, {
        ...params,
        currency: currencyCode,
        value: cart.total.amount,
        items: cart.items.map((item, index) => lineItemToAnalyticsItem(item, index)),
        items_count: cart.items.length,
      });
    },

    clearCart(cart, params) {
      send(MAPPED_EVENT_NAMES.clearCart, {
        ...params,
        currency: currencyCode,
        value: cart.total.amount,
        items: cart.items.map((item, index) => lineItemToAnalyticsItem(item, index)),
        items_count: cart.items.length,
      });
    },

    beginCheckout(cart, params) {
      try {
        send(MAPPED_EVENT_NAMES.beginCheckout, {
          ...params,
          currency: cart.currency.code,
          value: cart.total.amount,
          items: cart.items.map((item, index) => lineItemToAnalyticsItem(item, index)),
          items_count: cart.items.length,
          coupon: cart.coupons?.[0]?.code,
        });
      } catch (e) {
        Logger.error(DEBUG_PREFIX, "beginCheckout", e);
      }
    },

    addShippingInfo(cart, params, shipmentMethodOption) {
      try {
        send(MAPPED_EVENT_NAMES.addShippingInfo, {
          ...params,
          shipping_tier: shipmentMethodOption,
          currency: cart?.shippingPrice.currency.code,
          value: cart?.shippingPrice.amount,
          coupon: cart?.coupons?.[0]?.code,
          items: cart?.items.map((item, index) => lineItemToAnalyticsItem(item, index)),
          items_count: cart?.items.length,
        });
      } catch (e) {
        Logger.error(DEBUG_PREFIX, "addShippingInfo", e);
      }
    },

    addPaymentInfo(cart, params, paymentGatewayCode) {
      try {
        send(MAPPED_EVENT_NAMES.addPaymentInfo, {
          ...params,
          payment_type: paymentGatewayCode,
          currency: cart?.currency?.code,
          value: cart?.total?.amount,
          coupon: cart?.coupons?.[0]?.code,
          items: cart?.items.map((item, index) => lineItemToAnalyticsItem(item, index)),
          items_count: cart?.items.length,
        });
      } catch (e) {
        Logger.error(DEBUG_PREFIX, "addPaymentInfo", e);
      }
    },

    purchase(order, params) {
      try {
        send(MAPPED_EVENT_NAMES.purchase, {
          ...params,
          currency: order.currency?.code,
          transaction_id: order.id,
          value: order.subTotal?.amount,
          coupon: order.coupons?.[0],
          shipping: order.shippingTotal?.amount,
          tax: order.taxTotal?.amount,
          items: order.items.map((item, index) => lineItemToAnalyticsItem(item, index)),
          items_count: order?.items?.length,
        });
      } catch (e) {
        Logger.error(DEBUG_PREFIX, "purchase", e);
      }
    },

    placeOrder(order, params) {
      try {
        send(MAPPED_EVENT_NAMES.placeOrder, {
          ...params,
          currency: order.currency?.code,
          transaction_id: order.id,
          value: order.subTotal?.amount,
          coupon: order.coupons?.[0],
          shipping: order.shippingTotal?.amount,
          tax: order.taxTotal?.amount,
          items: order.items?.map((item, index) => lineItemToAnalyticsItem(item, index)),
          items_count: order.items?.length,
        });
      } catch (e) {
        Logger.error(DEBUG_PREFIX, "placeOrder", e);
      }
    },

    search(searchTerm, visibleItems = [], itemsCount = 0) {
      send(MAPPED_EVENT_NAMES.search, {
        search_term: searchTerm,
        items_count: itemsCount,
        visible_items: toCSV(visibleItems.map((el) => el.code)),
      });
    },

    viewSearchResults(searchTerm, params) {
      send(MAPPED_EVENT_NAMES.viewSearchResults, {
        ...params,
        search_term: searchTerm,
        visible_items: toCSV(params?.visible_items?.map((el) => el.code) ?? []),
        results_count: params?.results_count,
        results_page: params?.results_page,
      });
    },

    login(method, params) {
      send(MAPPED_EVENT_NAMES.login, {
        ...params,
        method,
      });
    },

    signUp(method, params) {
      send(MAPPED_EVENT_NAMES.signUp, {
        ...params,
        method,
      });
    },
  };
}
