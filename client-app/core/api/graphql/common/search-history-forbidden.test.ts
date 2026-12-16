import { ApolloClient, ApolloLink, InMemoryCache, Observable } from "@apollo/client/core";
import { DefaultApolloClient } from "@vue/apollo-composable";
import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { errorHandlerLink } from "@/core/api/graphql/config/error-handler";
import { GraphQLErrorCode } from "@/core/api/graphql/enums";
import { graphqlErrorEvent } from "@/shared/broadcast";
import { saveSearchQuery } from "./mutations/saveSearchQuery";
import { useGetSearchHistoryQuery } from "./queries/getSearchHistory";

const mocks = vi.hoisted(() => ({
  emit: vi.fn(),
  client: { current: undefined as ApolloClient<unknown> | undefined },
}));

vi.mock("@/shared/broadcast", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/broadcast")>();
  return { ...actual, useBroadcast: () => ({ ...actual.useBroadcast(), emit: mocks.emit }) };
});

vi.mock("@/core/globals", () => ({ globals: { storeId: "B2B-store" } }));

vi.mock("@/core/api/graphql/client", () => ({
  apolloClient: { mutate: (options: never) => mocks.client.current?.mutate(options) },
}));

function refuseWith(code?: GraphQLErrorCode): ApolloClient<unknown> {
  const server = new ApolloLink(
    () =>
      new Observable((observer) => {
        observer.next({ data: null, errors: [{ message: "Access denied.", extensions: code ? { code } : {} }] });
        observer.complete();
      }),
  );

  return new ApolloClient({ cache: new InMemoryCache(), link: ApolloLink.from([errorHandlerLink, server]) });
}

async function loadHistory(client: ApolloClient<unknown>): Promise<void> {
  const wrapper = mount(
    defineComponent({
      setup() {
        const { load } = useGetSearchHistoryQuery();
        void Promise.resolve(load()).catch(() => undefined);
        return () => null;
      },
    }),
    { global: { provide: { [DefaultApolloClient as symbol]: client } } },
  );

  await flushPromises();
  wrapper.unmount();
}

describe("search history the server refuses", () => {
  beforeEach(() => {
    mocks.emit.mockClear();
  });

  it("does not leave the page or notify when the history is forbidden", async () => {
    await loadHistory(refuseWith(GraphQLErrorCode.Forbidden));

    expect(mocks.emit).not.toHaveBeenCalled();
  });

  it("does not leave the page or notify when saving a query is forbidden", async () => {
    mocks.client.current = refuseWith(GraphQLErrorCode.Forbidden);

    await expect(saveSearchQuery({ query: "printer" })).rejects.toThrow("Access denied.");

    expect(mocks.emit).not.toHaveBeenCalled();
  });

  it("still notifies when the history fails for another reason", async () => {
    await loadHistory(refuseWith());

    expect(mocks.emit.mock.calls.map(([event]) => event as string)).toEqual([graphqlErrorEvent]);
  });
});
