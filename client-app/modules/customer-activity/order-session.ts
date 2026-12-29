import { registerOperationHeaders } from "@/core/api/graphql/config/links/operation-headers";
import { HTTP_ENDPOINT_URL } from "@/core/api/graphql/consts";
import { OperationNames } from "@/core/api/graphql/types";

/** The backend puts its value on the `order_created` event it records in the same request. */
export const SESSION_HEADER = "X-Customer-Activity-Session";

/** The names under which the storefront sends `createOrderFromCart`. */
export const ORDER_OPERATIONS = [OperationNames.Mutation.CreateOrderFromCart] as const;

/**
 * The platform records an order itself, in the request that creates it, and cannot see the visit that led to it. So that
 * request names its session, when there is one to name.
 *
 * Before it sends such a header to another origin, a browser asks that origin, and refuses the whole request, the order
 * with it, unless the header is allowed there. So another origin gets it only when `allowedOrigins` lists it.
 */
export function sendSessionWithOrders(
  joinSession: () => string | undefined,
  allowedOrigins: readonly string[] = [],
): void {
  if (!mayCarrySession(HTTP_ENDPOINT_URL, allowedOrigins)) {
    return;
  }

  registerOperationHeaders(ORDER_OPERATIONS, () => {
    const sessionId = joinSession();

    return sessionId ? { [SESSION_HEADER]: sessionId } : undefined;
  });
}

function mayCarrySession(endpoint: string, allowedOrigins: readonly string[]): boolean {
  const origin = getOrigin(endpoint);

  return origin !== undefined && [location.href, ...allowedOrigins].some((allowed) => getOrigin(allowed) === origin);
}

/** None for what cannot be parsed, nor for an opaque origin (`null`), which is not the same even as itself. */
function getOrigin(url: string): string | undefined {
  try {
    const { origin } = new URL(url, location.href);

    return origin === "null" ? undefined : origin;
  } catch {
    return undefined;
  }
}
