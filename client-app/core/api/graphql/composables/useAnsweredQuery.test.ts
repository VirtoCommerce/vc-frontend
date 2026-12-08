import { ApolloClient, ApolloLink, InMemoryCache, Observable, gql } from "@apollo/client/core";
import { DefaultApolloClient, provideApolloClient, useQuery } from "@vue/apollo-composable";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { computed, defineComponent, effectScope, h, ref } from "vue";
import { afterContentSettles, describeScrollBox } from "@/ui-kit/test-mocks/describe-scroll-box.mock";
import {
  ANSWERS,
  SEARCH_DEBOUNCE_MS,
  SELECTED,
  WITH_MESSAGES,
  announced,
  isSelectAllDisabled,
  mountWithReactiveProps,
  selectAllProps,
} from "@/ui-kit/test-mocks/vc-select-harness.mock";
import { useAnsweredQuery } from "./useAnsweredQuery";
import type { VueWrapper } from "@vue/test-utils";

const SEARCH_DOCUMENT = gql`
  query Search($keyword: String!) {
    search(keyword: $keyword) {
      items
    }
  }
`;

type ConsumerOptionsType = {
  fetchPolicy?: "network-only" | "cache-first";
  keepPreviousResult?: boolean;
  debounce?: number;
  minLength?: number;
};

type FrameType = { typed: string; shown?: string; answered?: string; failed: boolean };

enableAutoUnmount(afterEach);

function mountConsumer({
  fetchPolicy = "network-only",
  keepPreviousResult = true,
  debounce,
  minLength,
}: ConsumerOptionsType = {}) {
  const requests: { keyword: string; cancelled: boolean; respond: () => void; fail: () => void }[] = [];
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      (operation) =>
        new Observable((observer) => {
          const request = {
            keyword: operation.variables.keyword as string,
            cancelled: false,
            respond: () => {
              observer.next({ data: { search: { __typename: "SearchResult", items: [`${request.keyword}#1`] } } });
              observer.complete();
            },
            fail: () => observer.error(new Error(request.keyword)),
          };

          requests.push(request);

          return () => {
            request.cancelled = true;
          };
        }),
    ),
  });
  const keyword = ref("");
  const frames: FrameType[] = [];
  let answeredQuery = computed<string | undefined>(() => undefined);

  const consumer = defineComponent({
    setup() {
      const isEnabled = computed(() => !minLength || !keyword.value || keyword.value.length >= minLength);
      const queryReturn = useQuery<{ search: { items: string[] } }, { keyword: string }>(
        SEARCH_DOCUMENT,
        () => ({ keyword: keyword.value }),
        () => ({ fetchPolicy, keepPreviousResult, debounce, enabled: isEnabled.value }),
      );
      const { result, error, loading } = queryReturn;

      answeredQuery = useAnsweredQuery(queryReturn, (variables) => variables?.keyword);

      return () => {
        frames.push({
          typed: keyword.value,
          shown: result.value?.search.items[0]?.split("#")[0],
          answered: answeredQuery.value,
          failed: !!error.value && !loading.value,
        });

        return h("div");
      };
    },
  });

  mount(consumer, { global: { provide: { [DefaultApolloClient]: client } } });

  async function type(value: string) {
    keyword.value = value;
    await vi.advanceTimersByTimeAsync(0);
  }

  async function respond(expected: string, outcome: "respond" | "fail" = "respond") {
    const request = requests.find((candidate) => candidate.keyword === expected && !candidate.cancelled);

    expect(request).toBeDefined();
    requests.splice(requests.indexOf(request!), 1);
    request![outcome]();
    await vi.advanceTimersByTimeAsync(0);
  }

  return { type, respond, requests, frames, answered: () => answeredQuery.value };
}

// A failed query counts as answered, so the echo may claim it while its items are not shown; a skipped
// one is never answered.
function claimsUnanswered(frames: FrameType[]): FrameType[] {
  return frames.filter((frame) => frame.answered === frame.typed && frame.shown !== frame.typed && !frame.failed);
}

describe("useAnsweredQuery", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
  });

  it.each([
    ["keeping the previous result", true],
    ["dropping the previous result", false],
  ])("holds the previous query while a network-only query loads, %s", async (_label, keepPreviousResult) => {
    const { type, respond, frames, answered } = mountConsumer({ keepPreviousResult });

    expect(answered()).toBeUndefined();

    await respond("");

    expect(answered()).toBe("");

    await type("a");

    expect(answered()).toBe("");

    await respond("a");

    expect(answered()).toBe("a");

    await type("");

    expect(answered()).toBe("a");

    await respond("");

    expect(answered()).toBe("");
    expect(claimsUnanswered(frames)).toEqual([]);
  });

  it("moves to a cached query at once", async () => {
    const { type, respond, requests, frames, answered } = mountConsumer({ fetchPolicy: "cache-first" });

    await respond("");
    await type("a");
    await respond("a");
    await type("");

    expect(answered()).toBe("");

    await type("a");

    expect(answered()).toBe("a");
    expect(requests).toEqual([]);
    expect(claimsUnanswered(frames)).toEqual([]);
  });

  it("holds the previous query while useQuery debounces the new one", async () => {
    const { type, respond, requests, frames, answered } = mountConsumer({ debounce: 100 });

    await respond("");
    await type("a");
    await vi.advanceTimersByTimeAsync(50);

    expect(requests).toEqual([]);
    expect(answered()).toBe("");

    await vi.advanceTimersByTimeAsync(50);
    await respond("a");

    expect(answered()).toBe("a");
    expect(claimsUnanswered(frames)).toEqual([]);
  });

  it("leaves a skipped query unanswered until a sent query is answered", async () => {
    const { type, respond, requests, frames, answered } = mountConsumer({ minLength: 2 });

    await respond("");
    await type("ab");
    await respond("ab");
    await type("a");

    expect(answered()).toBeUndefined();
    expect(requests).toEqual([]);

    await type("abc");

    expect(answered()).toBeUndefined();

    await respond("abc");

    expect(answered()).toBe("abc");
    expect(claimsUnanswered(frames)).toEqual([]);
  });

  it("moves to a failed query, whose items the consumer has to clear", async () => {
    // apollo-composable calls ObservableQuery methods deprecated in Apollo 3.14 on an error.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    onTestFinished(() => warn.mockRestore());

    const { type, respond, frames, answered } = mountConsumer();

    await respond("");
    await type("a");
    await respond("a", "fail");

    expect(answered()).toBe("a");

    await type("ab");

    expect(answered()).toBe("a");

    await respond("ab");

    expect(answered()).toBe("ab");
    expect(claimsUnanswered(frames)).toEqual([]);
  });

  it("follows only the latest of queries typed in quick succession", async () => {
    const { type, respond, requests, frames, answered } = mountConsumer();

    await respond("");
    await type("a");
    await type("ab");

    // The older request answers late, whether or not Apollo has torn it down yet.
    requests.find(({ keyword }) => keyword === "a")?.respond();
    await vi.advanceTimersByTimeAsync(0);

    expect(answered()).toBe("");

    await respond("ab");

    expect(answered()).toBe("ab");
    expect(claimsUnanswered(frames)).toEqual([]);
  });
});

describe("useAnsweredQuery bound to a server-filter VcSelect", () => {
  const COUNTED_SEARCH_DOCUMENT = gql`
    query Search($keyword: String!) {
      search(keyword: $keyword) {
        items
        total
        selectedCount
      }
    }
  `;

  const SEARCH_ANSWERS: typeof ANSWERS = {
    ...ANSWERS,
    ab: { items: ["Abkhazia", "Zimbabwe"], total: 12, selectedCount: 0 },
    abc: { items: ["ABC Islands"], total: 1, selectedCount: 0 },
  };

  type ApolloConsumerOptionsType = {
    fetchPolicy: "network-only" | "cache-first";
    debounce?: number;
    skipShort?: boolean;
    // Skips every shorter query, the empty one at mount included.
    minLength?: number;
    paged?: boolean;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
  });

  function mountApolloConsumer({ fetchPolicy, debounce, skipShort, minLength = 0, paged }: ApolloConsumerOptionsType) {
    const requests: { keyword: string; respond: () => void; fail: () => void }[] = [];
    const client = new ApolloClient({
      cache: new InMemoryCache(),
      link: new ApolloLink(
        (operation) =>
          new Observable((observer) => {
            const keyword = operation.variables.keyword as string;

            requests.push({
              keyword,
              respond: () => {
                observer.next({ data: { search: { __typename: "SearchResult", ...SEARCH_ANSWERS[keyword] } } });
                observer.complete();
              },
              fail: () => observer.error(new Error(keyword)),
            });
          }),
      ),
    });
    const keyword = ref("");
    const isEnabled = computed(() => (!skipShort || keyword.value.length !== 1) && keyword.value.length >= minLength);
    const scope = effectScope();
    // Each `load-more` the select emits, and whether Apollo had a query to page then.
    const loadMores: { keyword: string; querying: boolean }[] = [];

    onTestFinished(() => scope.stop());

    const { result, error, loading, query, answeredQuery } = scope.run(() => {
      const queryReturn = provideApolloClient(client)(() =>
        useQuery<{ search: (typeof ANSWERS)[string] }, { keyword: string }>(
          COUNTED_SEARCH_DOCUMENT,
          () => ({ keyword: keyword.value }),
          () => ({ fetchPolicy, keepPreviousResult: true, debounce, enabled: isEnabled.value }),
        ),
      );

      return { ...queryReturn, answeredQuery: useAnsweredQuery(queryReturn, (variables) => variables?.keyword) };
    })!;
    const onSelectAll = vi.fn();

    const wrapper = mountWithReactiveProps(
      () => ({
        ...selectAllProps,
        // Apollo keeps the previous result on an error, so the consumer shows no items, as the docs ask.
        ...(error.value ? { items: [] } : result.value?.search),
        hasNextPage: paged && !!result.value && result.value.search.items.length < result.value.search.total,
        answeredQuery: answeredQuery.value,
        loading: loading.value,
        onSelectAll,
        onLoadMore: () => loadMores.push({ keyword: keyword.value, querying: !!query.value }),
        autocomplete: true,
        serverFilter: true,
        modelValue: SELECTED,
        onSearch: (value: string) => {
          keyword.value = value;
        },
      }),
      undefined,
      WITH_MESSAGES,
    );

    async function respond(expected: string, outcome: "respond" | "fail" = "respond") {
      const request = requests.shift();

      expect(request?.keyword).toBe(expected);
      request?.[outcome]();
      await vi.advanceTimersByTimeAsync(0);
    }

    return {
      wrapper,
      requests,
      respond,
      onSelectAll,
      loadMores,
      answered: () => answeredQuery.value,
      shown: () => result.value?.search.items,
    };
  }

  async function typeInto(wrapper: VueWrapper, value: string) {
    await wrapper.get("input").setValue(value);
    await vi.advanceTimersByTimeAsync(value ? SEARCH_DEBOUNCE_MS : 0);
  }

  const state = (wrapper: VueWrapper) => ({
    count: wrapper.get(".vc-select-all__count").text(),
    disabled: isSelectAllDisabled(wrapper),
  });

  it("counts the previous result while every query goes to the network", async () => {
    const { wrapper, respond } = mountApolloConsumer({ fetchPolicy: "network-only" });

    await respond("");
    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "a");

    expect(state(wrapper)).toEqual({ count: "40 of 500", disabled: true });

    await respond("a");

    expect(state(wrapper)).toEqual({ count: "1 of 10", disabled: false });

    await typeInto(wrapper, "");

    expect(state(wrapper)).toEqual({ count: "1 of 10", disabled: true });

    await respond("");

    expect(state(wrapper)).toEqual({ count: "40 of 500", disabled: false });
  });

  it("counts a cached result at once", async () => {
    const { wrapper, requests, respond } = mountApolloConsumer({ fetchPolicy: "cache-first" });

    await respond("");
    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "a");
    await respond("a");
    await typeInto(wrapper, "");

    expect(state(wrapper)).toEqual({ count: "40 of 500", disabled: false });

    await typeInto(wrapper, "a");

    expect(state(wrapper)).toEqual({ count: "1 of 10", disabled: false });
    expect(requests).toEqual([]);
  });

  it("counts the previous result while `useQuery` debounces the query", async () => {
    const { wrapper, requests, respond } = mountApolloConsumer({ fetchPolicy: "network-only", debounce: 100 });

    await respond("");
    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "a");
    await vi.advanceTimersByTimeAsync(50);

    expect(requests).toEqual([]);
    expect(state(wrapper)).toEqual({ count: "40 of 500", disabled: true });

    await vi.advanceTimersByTimeAsync(50);
    await respond("a");

    expect(state(wrapper)).toEqual({ count: "1 of 10", disabled: false });
  });

  it("leaves a query it skips right after the empty one unanswered, holding Select all and the count", async () => {
    const { wrapper, requests, respond, answered } = mountApolloConsumer({
      fetchPolicy: "network-only",
      skipShort: true,
    });

    await respond("");
    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "a");

    expect(requests).toEqual([]);
    expect(answered()).toBeUndefined();
    expect(state(wrapper)).toEqual({ count: "40 of 500", disabled: true });
    expect(announced(wrapper)).toBe("");
  });

  it("leaves a skipped query unanswered over the answered query's result, holding Select all and paging", async () => {
    const { wrapper, requests, respond, answered, shown } = mountApolloConsumer({
      fetchPolicy: "network-only",
      skipShort: true,
      paged: true,
    });

    await respond("");
    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "ab");
    await respond("ab");
    await typeInto(wrapper, "a");

    expect(requests).toEqual([]);
    expect(shown()).toEqual(SEARCH_ANSWERS.ab.items);
    expect(answered()).toBeUndefined();
    expect(state(wrapper)).toEqual({ count: "0 of 12", disabled: true });
    expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(false);
    expect(wrapper.find(".vc-select__loading").exists()).toBe(false);
  });

  it("holds Select all for the empty query cleared to after a skip, until Apollo answers it", async () => {
    const { wrapper, respond, onSelectAll, answered } = mountApolloConsumer({
      fetchPolicy: "network-only",
      skipShort: true,
    });

    await respond("");
    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "ab");
    await respond("ab");
    await typeInto(wrapper, "a");
    await typeInto(wrapper, "");

    expect(answered()).toBeUndefined();
    expect(isSelectAllDisabled(wrapper)).toBe(true);

    wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

    expect(onSelectAll).not.toHaveBeenCalled();
    expect(wrapper.findComponent({ name: "VcSelect" }).emitted("update:modelValue")).toBeUndefined();

    await respond("");

    expect(answered()).toBe("");
    expect(state(wrapper)).toEqual({ count: "40 of 500", disabled: false });
  });

  it("holds Select all for a failed query typed again after a skip, until Apollo answers it", async () => {
    // apollo-composable calls ObservableQuery methods deprecated in Apollo 3.14 on an error.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    onTestFinished(() => warn.mockRestore());

    const { wrapper, respond, onSelectAll, answered, shown } = mountApolloConsumer({
      fetchPolicy: "network-only",
      skipShort: true,
    });

    await respond("");
    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "ab");
    await respond("ab", "fail");
    await typeInto(wrapper, "a");
    await typeInto(wrapper, "ab");

    // Apollo restarts the query and shows the empty query's result again while "ab" is on its way.
    expect(shown()).toEqual(ANSWERS[""].items);
    expect(isSelectAllDisabled(wrapper)).toBe(true);
    expect(announced(wrapper)).toBe("ui_kit.messages.loading_text");

    wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

    expect(onSelectAll).not.toHaveBeenCalled();
    expect(answered()).not.toBe("ab");

    await respond("ab");

    expect(answered()).toBe("ab");
    expect(state(wrapper)).toEqual({ count: "0 of 12", disabled: false });
    expect(announced(wrapper)).toBe("12 results available");
  });

  it("asks for no page of a query typed again after a skip until Apollo answers it, then asks again", async () => {
    const { wrapper, respond, loadMores } = mountApolloConsumer({
      fetchPolicy: "network-only",
      skipShort: true,
      paged: true,
    });

    await respond("");
    await wrapper.get("input").trigger("click");
    // A page too short to scroll: the list rests at its end.
    describeScrollBox(wrapper.get(".vc-scrollbar").element as HTMLElement, {
      clientHeight: 400,
      scrollHeight: 400,
      scrollTop: 0,
    });
    await typeInto(wrapper, "ab");
    await respond("ab");
    await afterContentSettles();

    expect(loadMores).toEqual([{ keyword: "ab", querying: true }]);

    await typeInto(wrapper, "a");
    await typeInto(wrapper, "ab");
    await afterContentSettles();

    expect(loadMores).toEqual([{ keyword: "ab", querying: true }]);

    await respond("ab");
    await afterContentSettles();

    expect(loadMores).toEqual([
      { keyword: "ab", querying: true },
      { keyword: "ab", querying: true },
    ]);
  });

  it("leaves a query skipped from mount unanswered, with no loading row, until a sent query is answered", async () => {
    const { wrapper, requests, respond, answered } = mountApolloConsumer({ fetchPolicy: "network-only", minLength: 2 });

    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "a");

    expect(requests).toEqual([]);
    expect(answered()).toBeUndefined();
    expect(isSelectAllDisabled(wrapper)).toBe(true);
    expect(wrapper.find(".vc-select__loading").exists()).toBe(false);
    expect(announced(wrapper)).toBe("");

    await typeInto(wrapper, "abc");

    expect(answered()).toBeUndefined();

    await respond("abc");

    expect(answered()).toBe("abc");
    expect(state(wrapper)).toEqual({ count: "0 of 1", disabled: false });
    expect(wrapper.find(".vc-select__loading").exists()).toBe(false);
    expect(announced(wrapper)).toBe("1 results available");
  });

  it("holds Select all and paging for a skipped query, with no spinner, until a sent query is answered", async () => {
    const { wrapper, respond, onSelectAll } = mountApolloConsumer({
      fetchPolicy: "network-only",
      skipShort: true,
      paged: true,
    });
    const held = () => ({
      ...state(wrapper),
      paging: wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage"),
      spinner: wrapper.find(".vc-select__loading").exists() || wrapper.find(".vc-load-more--loading").exists(),
      announced: announced(wrapper),
    });

    await respond("");
    await wrapper.get("input").trigger("click");
    await typeInto(wrapper, "ab");
    await respond("ab");

    expect(held()).toEqual({
      count: "0 of 12",
      disabled: false,
      paging: true,
      spinner: false,
      announced: "12 results available",
    });

    await typeInto(wrapper, "a");
    wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

    expect(held()).toEqual({ count: "0 of 12", disabled: true, paging: false, spinner: false, announced: "" });
    expect(onSelectAll).not.toHaveBeenCalled();

    await typeInto(wrapper, "abc");
    await respond("abc");

    expect(held()).toEqual({
      count: "0 of 1",
      disabled: false,
      paging: false,
      spinner: false,
      announced: "1 results available",
    });

    await wrapper.get(".vc-select-all input").trigger("change");

    expect(onSelectAll).toHaveBeenCalledExactlyOnceWith({ action: "select-all", query: "abc" });
  });
});
