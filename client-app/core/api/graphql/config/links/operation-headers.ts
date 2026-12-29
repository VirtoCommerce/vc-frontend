import { ApolloLink } from "@apollo/client/core";
import { omit } from "lodash-es";
import { Logger } from "@/core/utilities/logger";
import type { DefaultContext } from "@apollo/client/core";

type HeadersType = Record<string, string>;
type GetHeadersType = () => HeadersType | undefined;
type ContextType = DefaultContext & { headers?: HeadersType; addedHeaderNames?: string[] };

const registrations: { operationNames: readonly string[]; getHeaders: GetHeadersType }[] = [];

/**
 * Adds headers to the requests of the named operations, from outside core: a module calls this when it starts, so core
 * names neither the module's header nor who carries it. What `getHeaders` returns joins the headers the request has
 * already and replaces none of them.
 *
 * `getHeaders` is asked each time such an operation is handed over to be sent, and for no other operation. The
 * interceptors of `apolloFetch` run after that, a token refresh among them: what changes meanwhile does not change the
 * request.
 */
export function registerOperationHeaders(operationNames: readonly string[], getHeaders: GetHeadersType): void {
  registrations.push({ operationNames, getHeaders });
}

/** A header is never worth the operation it goes with: one that fails, or that `fetch` would refuse, is left out. */
function readHeaders(getHeaders: GetHeadersType): HeadersType {
  try {
    return Object.fromEntries(new Headers(getHeaders()));
  } catch (e) {
    Logger.error("[operationHeadersLink] headers not added:", e);
    return {};
  }
}

export const operationHeadersLink = new ApolloLink((operation, forward) => {
  const provided = registrations
    .filter(({ operationNames }) => operationNames.includes(operation.operationName))
    .map(({ getHeaders }) => readHeaders(getHeaders));

  if (provided.length) {
    operation.setContext(({ headers, addedHeaderNames = [] }: ContextType) => {
      // A link above may send one operation twice, as the queue does: what was added the first time is no header of its own.
      const own = omit(headers, addedHeaderNames);
      const added = omit(Object.assign({}, ...provided) as HeadersType, Object.keys(own));

      return { headers: { ...added, ...own }, addedHeaderNames: Object.keys(added) };
    });
  }

  return forward(operation);
});
