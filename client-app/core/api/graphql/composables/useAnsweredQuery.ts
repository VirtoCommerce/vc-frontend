import { computed, unref } from "vue";
import type { OperationVariables } from "@apollo/client/core";
import type { UseQueryReturn } from "@vue/apollo-composable";
import type { ComputedRef } from "vue";

type AnsweredQuerySourceType<TResult, TVariables extends OperationVariables> = Pick<
  UseQueryReturn<TResult, TVariables>,
  "query" | "loading" | "variables" | "options"
>;

/**
 * The search query a `useQuery` result answers, for VcSelect's `answered-query` with `server-filter`.
 * It moves to new variables only once their result is in. While a query is skipped with
 * `enabled: false`, it stays on the last answered query, whose result Apollo leaves on screen (with
 * none answered yet, it echoes the skipped one). A failed query counts as answered, so clear the
 * items on error.
 * @param queryReturn - What `useQuery` returned.
 * @param getQuery - Picks the search text out of the variables.
 */
export function useAnsweredQuery<TResult, TVariables extends OperationVariables>(
  queryReturn: AnsweredQuerySourceType<TResult, TVariables>,
  getQuery: (variables: TVariables | undefined) => string | undefined,
): ComputedRef<string | undefined> {
  const { query, loading, variables, options } = queryReturn;

  // `loading ? previous : variables` would claim new variables before `loading` rises for them.
  return computed((previous) => {
    // A skipped query leaves the previous result on screen; with none answered yet, nothing is shown.
    if (unref(options).enabled === false) {
      return previous ?? getQuery(variables.value);
    }

    return loading.value || !query.value ? previous : getQuery(query.value.variables);
  });
}
