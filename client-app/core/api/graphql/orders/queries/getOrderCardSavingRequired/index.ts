import { gql } from "graphql-tag";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { globals } from "@/core/globals";
import { Logger } from "@/core/utilities";
import { graphqlClient } from "../../../client";

/**
 * Written by hand, not generated: a backend whose xOrder has no `cardSavingRequired` yet fails only
 * this query, and the card form then lets the customer choose, as before.
 */
const GET_ORDER_CARD_SAVING_REQUIRED = gql`
  query GetOrderCardSavingRequired($id: String, $cultureName: String) {
    order(id: $id, cultureName: $cultureName) {
      id
      cardSavingRequired
    }
  }
`;

type GetOrderCardSavingRequiredQueryType = {
  order?: { id: string; cardSavingRequired?: boolean | null } | null;
};

/**
 * Whether paying the order saves the card whatever the form sends, e.g. because a subscription of the order will charge
 * it later. The server decides, so it holds on the order's payment page opened in another browser tab too.
 */
export async function getOrderCardSavingRequired(orderId: string): Promise<boolean> {
  try {
    const { data } = await graphqlClient.query<GetOrderCardSavingRequiredQueryType>({
      query: GET_ORDER_CARD_SAVING_REQUIRED,
      variables: { id: orderId, cultureName: globals.cultureName },
      fetchPolicy: "network-only",
      context: SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    });

    return data?.order?.cardSavingRequired === true;
  } catch (e) {
    Logger.warn(getOrderCardSavingRequired.name, e);
    return false;
  }
}
