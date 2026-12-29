import { ApolloLink, Observable, execute } from "@apollo/client/core";
import { parse } from "graphql";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateOrderFromCartDocument } from "@/core/api/graphql/types";
import { ORDER_OPERATIONS, SESSION_HEADER } from "./order-session";
import type { OperationDefinitionNode } from "graphql";

const hoisted = vi.hoisted(() => ({ endpoint: "" }));

vi.mock("@/core/api/graphql/consts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/api/graphql/consts")>()),
  get HTTP_ENDPOINT_URL() {
    return hoisted.endpoint;
  },
}));

const sources = import.meta.glob<string>("/client-app/**/mutations/**/*.graphql", {
  eager: true,
  import: "default",
  query: "?raw",
});

function createsOrderFromCart({ selectionSet }: OperationDefinitionNode): boolean {
  return selectionSet.selections.some((field) => "name" in field && field.name.value === "createOrderFromCart");
}

/** The order's request, with the header registered anew. None if it has not left by the time the call returns. */
async function placeOrder(joinSession: () => string | undefined, allowedOrigins?: readonly string[]) {
  vi.resetModules();
  const { operationHeadersLink } = await import("@/core/api/graphql/config/links/operation-headers");
  const { sendSessionWithOrders } = await import("./order-session");
  sendSessionWithOrders(joinSession, allowedOrigins);

  let request: { session: string | null } | undefined;
  const network = new ApolloLink((operation) => {
    request = { session: new Headers(operation.getContext().headers as HeadersInit | undefined).get(SESSION_HEADER) };
    return Observable.of({ data: {} });
  });
  execute(ApolloLink.from([operationHeadersLink, network]), { query: CreateOrderFromCartDocument }).subscribe({});

  return request;
}

beforeEach(() => {
  hoisted.endpoint = "/graphql";
});

// Only of this field: a mutation that places an order through another one is not looked for, and carries no session.
describe("ORDER_OPERATIONS", () => {
  it("has the name of every document of the storefront that calls `createOrderFromCart`, and no other", () => {
    const names = Object.values(sources)
      .flatMap((source) => parse(source).definitions)
      .filter((definition) => "operation" in definition)
      .filter(createsOrderFromCart)
      .map(({ name }) => name?.value);

    expect(ORDER_OPERATIONS).toEqual(names);
  });
});

describe("sendSessionWithOrders", () => {
  it.each<[string, string, string[] | undefined]>([
    ["the storefront's own origin, by a path", "/graphql", undefined],
    ["the storefront's own origin, by its full address", `${location.origin}/graphql`, undefined],
    ["the storefront's own origin next to an allowed one", "/graphql", ["https://api.example.com"]],
    ["an allowed origin", "https://api.example.com/graphql", ["https://cdn.example.com", "https://api.example.com"]],
    ["an allowed origin written another way", "https://api.example.com/graphql", ["https://API.example.com:443/"]],
  ])("sends the session to %s", async (_case, endpoint, allowedOrigins) => {
    hoisted.endpoint = endpoint;

    expect(await placeOrder(() => "session-1", allowedOrigins)).toEqual({ session: "session-1" });
  });

  it.each<[string, string, string[] | undefined]>([
    ["another origin", "https://api.example.com/graphql", undefined],
    ["another origin without a scheme", "//api.example.com/graphql", undefined],
    ["another port of the storefront's host", `${location.protocol}//${location.hostname}:8443/graphql`, undefined],
    [
      "an origin that only begins as an allowed one",
      "https://api.example.com.test/graphql",
      ["https://api.example.com"],
    ],
    ["an allowed host under another scheme", "http://api.example.com/graphql", ["https://api.example.com"]],
    ["an address that cannot be parsed, allowed or not", "https://", ["https://"]],
    ["an address without an origin, allowed or not", "data:,graphql", ["data:,graphql"]],
  ])("sends the order without it to %s", async (_case, endpoint, allowedOrigins) => {
    hoisted.endpoint = endpoint;
    const joinSession = vi.fn(() => "session-1");

    expect(await placeOrder(joinSession, allowedOrigins)).toEqual({ session: null });
    expect(joinSession).not.toHaveBeenCalled();
  });

  it.each<[string, () => string | undefined]>([
    ["there is none", () => undefined],
    [
      "it cannot be read",
      () => {
        throw new Error("broken");
      },
    ],
    ["`fetch` would refuse it", () => "визит"],
  ])("sends the order at once without a session when %s", async (_case, joinSession) => {
    expect(await placeOrder(joinSession)).toEqual({ session: null });
  });
});
