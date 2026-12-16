import { useI18n } from "vue-i18n";
import { ValidationErrorObjectType } from "@/core/enums";
import { isReorderLineLimited, Logger } from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { useShortCart } from "@/shared/cart";
import { useNotifications } from "@/shared/notification";
import type { ReorderLineType } from "@/core/utilities";

/**
 * Adds reorder lines to the cart in one request and tells the shopper what was added, cut to stock or skipped.
 * @param notificationsGroup - keeps one toast of each kind per screen
 */
export function useReorderToCart(notificationsGroup: string) {
  const { t } = useI18n();
  const { addItemsToCart, changing } = useShortCart();
  const notifications = useNotifications();

  /**
   * @param getAddedText - the success text for the number of lines added
   * @returns whether the cart answered, so a dialog can close
   */
  async function addReorderLines(lines: ReorderLineType[], getAddedText: (count: number) => string): Promise<boolean> {
    try {
      const cart = await addItemsToCart(lines.map((line) => ({ productId: line.productId, quantity: line.quantity })));

      if (!cart) {
        return false;
      }

      const skipped = lines.filter((line) =>
        cart.validationErrors.some(
          (validationError) =>
            validationError.objectType === ValidationErrorObjectType.CatalogProduct &&
            validationError.objectId === line.productId,
        ),
      );
      const added = lines.filter((line) => !skipped.includes(line));

      notifyResult(added, added.filter(isReorderLineLimited), skipped, getAddedText);

      return true;
    } catch (e) {
      Logger.error(`${useReorderToCart.name}.${addReorderLines.name}`, e);
      return false;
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
