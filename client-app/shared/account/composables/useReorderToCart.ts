import { round } from "lodash-es";
import { useI18n } from "vue-i18n";
import { useAnalytics } from "@/core/composables/useAnalytics";
import { isReorderLineLimited, Logger } from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { isAddedToCart, useShortCart } from "@/shared/cart";
import { useNotifications } from "@/shared/notification";
import type { BulkLineItemFragment } from "@/core/api/graphql/types";
import type { ReorderLineType } from "@/core/utilities";

/** The digits the backend keeps of a price. */
const PRICE_PRECISION = 4;

/**
 * @param notificationsGroup - keeps one toast of each kind per screen
 */
export function useReorderToCart(notificationsGroup: string) {
  const { t } = useI18n();
  const { analytics } = useAnalytics();
  const { cart, addItemsToCart, changing } = useShortCart();
  const notifications = useNotifications();

  /**
   * @returns whether the cart answered, so a dialog can close
   */
  async function addReorderLines(lines: ReorderLineType[], getAddedText: (count: number) => string): Promise<boolean> {
    const previousCart = cart.value;

    try {
      const updatedCart = await addItemsToCart(
        lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
      );

      if (!updatedCart) {
        return false;
      }

      const added = lines.filter((line) => isAddedToCart(updatedCart, line.productId, previousCart));
      const skipped = lines.filter((line) => !added.includes(line));

      trackAddedLines(added);
      notifyResult(added, added.filter(isReorderLineLimited), skipped, getAddedText);

      return true;
    } catch (e) {
      Logger.error(`${useReorderToCart.name}.${addReorderLines.name}`, e);
      return false;
    }
  }

  function trackAddedLines(added: ReorderLineType[]): void {
    const items = added.map(toBulkLineItem).filter((item): item is BulkLineItemFragment => !!item);

    if (items.length) {
      analytics("addBulkItemsToCart", items, { source_block: "reorder" });
    }
  }

  function notifyResult(
    added: ReorderLineType[],
    limited: ReorderLineType[],
    skipped: ReorderLineType[],
    getAddedText: (count: number) => string,
  ): void {
    const separator = t("pages.account.orders.quick_list.list_separator");

    if (added.length) {
      notifications.success({
        text: getAddedText(added.length),
        group: notificationsGroup,
        singleInGroup: true,
        button: { text: t("common.buttons.view_cart"), to: { name: ROUTES.CART.NAME } },
      });
    }

    if (limited.length) {
      notifications.warning({
        text: t("pages.account.orders.reorder.limited", { names: limited.map((line) => line.name).join(separator) }),
        group: `${notificationsGroup}-limited`,
        singleInGroup: true,
      });
    }

    if (skipped.length) {
      notifications.warning({
        text: t("pages.account.orders.reorder.skipped", { names: skipped.map((line) => line.name).join(separator) }),
        group: `${notificationsGroup}-skipped`,
        singleInGroup: true,
      });
    }
  }

  return { addReorderLines, changing };
}

/** At today's price, not the order's: the line as the cart's bulk addition gives it. */
function toBulkLineItem({
  id,
  productId,
  sku,
  name,
  quantity,
  product,
}: ReorderLineType): BulkLineItemFragment | undefined {
  if (!product) {
    return undefined;
  }

  const { list, actual } = product.price;

  return {
    id,
    productId,
    sku,
    name,
    quantity,
    listPrice: list,
    salePrice: actual,
    discountAmount: { ...list, amount: round(list.amount - actual.amount, PRICE_PRECISION) },
  };
}
