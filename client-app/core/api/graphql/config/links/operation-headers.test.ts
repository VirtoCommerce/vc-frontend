import { ApolloLink, Observable, execute, gql } from "@apollo/client/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DefaultContext } from "@apollo/client/core";

const errorMock = vi.hoisted(() => vi.fn());

vi.mock("@/core/utilities/logger", () => ({ Logger: { error: errorMock } }));

const PLACE_ORDER = gql`
  mutation PlaceOrder {
    placeOrder {
      id
    }
  }
`;

const GET_ORDER = gql`
  query GetOrder {
    order {
      id
    }
  }
`;

let operationHeadersLink: ApolloLink;
let registerOperationHeaders: typeof import("./operation-headers").registerOperationHeaders;

/** The headers the operation reaches the network with. */
function run(query = PLACE_ORDER, context: DefaultContext = {}): unknown {
  let headers: unknown;
  const network = new ApolloLink((operation) => {
    headers = operation.getContext().headers;
    return Observable.of({ data: {} });
  });
  execute(ApolloLink.from([operationHeadersLink, network]), { query, context }).subscribe({});

  return headers;
}

describe("operationHeadersLink", () => {
  beforeEach(async () => {
    vi.resetModules();
    errorMock.mockReset();
    ({ operationHeadersLink, registerOperationHeaders } = await import("./operation-headers"));
  });

  it("leaves a request as it is while nothing is registered", () => {
    expect(run()).toBeUndefined();
  });

  it("adds the headers to the named operation next to those it has, and asks for them at each request", () => {
    let visit = 1;
    registerOperationHeaders(["PlaceOrder"], () => ({ "x-visit": `visit-${visit++}` }));

    expect(run(PLACE_ORDER, { headers: { "x-own": "own" } })).toEqual({ "x-own": "own", "x-visit": "visit-1" });
    expect(run()).toEqual({ "x-visit": "visit-2" });
  });

  it("neither asks for the headers nor adds them for another operation", () => {
    const getHeaders = vi.fn(() => ({ "x-visit": "visit-1" }));
    registerOperationHeaders(["PlaceOrder"], getHeaders);

    expect(run(GET_ORDER)).toBeUndefined();
    expect(getHeaders).not.toHaveBeenCalled();
  });

  it("adds what each registration for an operation gives", () => {
    registerOperationHeaders(["PlaceOrder"], () => ({ "x-visit": "visit-1" }));
    registerOperationHeaders(["PlaceOrder", "GetOrder"], () => ({ "x-source": "kiosk" }));
    registerOperationHeaders(["PlaceOrder"], () => undefined);

    expect(run()).toEqual({ "x-visit": "visit-1", "x-source": "kiosk" });
    expect(run(GET_ORDER)).toEqual({ "x-source": "kiosk" });
  });

  it("leaves a header the request has already as it is", () => {
    registerOperationHeaders(["PlaceOrder"], () => ({ "x-own": "added", "x-visit": "visit-1" }));

    expect(run(PLACE_ORDER, { headers: { "x-own": "own" } })).toEqual({ "x-own": "own", "x-visit": "visit-1" });
  });

  it("adds to an operation that is sent again only what there is to add by then", () => {
    let visit: string | undefined = "visit-1";
    let token = "token-1";
    const sent: unknown[] = [];
    registerOperationHeaders(["PlaceOrder"], () => (visit ? { "x-visit": visit } : undefined));

    const sendTwice = new ApolloLink((operation, forward) => {
      operation.setContext({ headers: { "x-token": token } });
      forward(operation).subscribe({});

      visit = undefined;
      token = "token-2";
      operation.setContext(({ headers }: DefaultContext) => ({
        headers: { ...(headers as Record<string, string>), "x-token": token },
      }));
      return forward(operation);
    });
    const network = new ApolloLink((operation) => {
      sent.push(operation.getContext().headers);
      return Observable.of({ data: {} });
    });
    execute(ApolloLink.from([sendTwice, operationHeadersLink, network]), { query: PLACE_ORDER }).subscribe({});

    expect(sent).toEqual([{ "x-token": "token-1", "x-visit": "visit-1" }, { "x-token": "token-2" }]);
  });

  it.each<[string, () => Record<string, string>]>([
    [
      "cannot be read",
      () => {
        throw new Error("broken");
      },
    ],
    ["`fetch` would refuse", () => ({ "x-visit": "визит" })],
  ])("sends the operation without a header that %s", (_case, getHeaders) => {
    registerOperationHeaders(["PlaceOrder"], getHeaders);
    registerOperationHeaders(["PlaceOrder"], () => ({ "x-source": "kiosk" }));

    expect(run()).toEqual({ "x-source": "kiosk" });
    expect(errorMock).toHaveBeenCalledTimes(1);
  });
});
