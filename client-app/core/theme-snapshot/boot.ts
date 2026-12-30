import { START_LOCATION } from "vue-router";
import { Logger, withTimeout } from "@/core/utilities";
import { isSiteBuilderEnabled } from "./enabled";
import { THEME_SNAPSHOT_LOG_SCOPE, THEME_SNAPSHOT_REFETCH_TIMEOUT_MS } from "./query";
import {
  isThemeForLanguage,
  isThemeSnapshotRejected,
  readThemeSnapshotResponse,
  requestThemeSnapshot,
  takeBootThemeSnapshotRequest,
} from "./request";
import { setupThemePreview } from "./theme-preview";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IThemeSnapshotRequest } from "./request";
import type { IPublishedTheme } from "./types";
import type { Router } from "vue-router";

export interface IThemeSnapshotContext {
  storeId: string;
  cultureName: string;
}

export interface IThemeSnapshotBoot {
  /** Starts early when the boot snapshot is for another context, so the second request runs alongside boot. */
  prepare(context: IThemeSnapshotContext): void;
  /** Waits for the snapshot up to the limit; a later one takes over as soon as it arrives. Never throws. */
  settle(context: IThemeSnapshotContext): Promise<void>;
}

// Forks may import it from here.
export { THEME_SNAPSHOT_REFETCH_TIMEOUT_MS } from "./query";

type OutcomeType = { result: IPublishedTheme | null } | { error: unknown };

export function startThemeSnapshot(fallback: { domain: string; cultureName?: string }): IThemeSnapshotBoot | undefined {
  if (!isSiteBuilderEnabled()) {
    return undefined;
  }

  const request = takeBootThemeSnapshotRequest() ?? requestThemeSnapshot(fallback);
  let refetch: Promise<OutcomeType> | undefined;
  let preview: Promise<void> | undefined;
  const settled = readOutcome(request);

  function getRefetch(context: IThemeSnapshotContext): Promise<OutcomeType> {
    refetch ??= readOutcome(requestThemeSnapshot({ ...context, permalink: request.variables.permalink }));
    return refetch;
  }

  async function apply(context: IThemeSnapshotContext): Promise<void> {
    const value = await settled;
    accept(isForOtherContext(value, context) ? await getRefetch(context) : value);
  }

  return {
    prepare(context) {
      preview = setupThemePreview(context.storeId);
      void settled.then((value) => {
        if (isForOtherContext(value, context)) {
          void getRefetch(context);
        }
      });
    },
    async settle(context) {
      await Promise.all([preview, withTimeout(apply(context), THEME_SNAPSHOT_REFETCH_TIMEOUT_MS)]);
    },
  };
}

/** Asks again after a failure. The first navigation does not retry: the request failed only moments before. */
export function installThemeSnapshotNavigation(router: Router, getContext: () => IThemeSnapshotContext): void {
  if (!isSiteBuilderEnabled()) {
    return;
  }

  const { hasFailed, isRejected } = useThemeSnapshot();
  let isRetrying = false;

  async function retry(context: IThemeSnapshotContext): Promise<void> {
    isRetrying = true;

    try {
      accept(await readOutcome(requestThemeSnapshot(context)));
    } finally {
      isRetrying = false;
    }
  }

  router.afterEach((to, from, failure) => {
    // A query or hash change (sorting, filters, an anchor) keeps the page.
    const isSamePage = from !== START_LOCATION && to.path === from.path;

    if (failure || isSamePage) {
      return;
    }

    if (from !== START_LOCATION && hasFailed.value && !isRejected.value && !isRetrying) {
      void retry(getContext());
    }
  });
}

function accept(outcome: OutcomeType): void {
  const { setPublished, setFailed } = useThemeSnapshot();

  if ("error" in outcome) {
    Logger.warn(
      `${THEME_SNAPSHOT_LOG_SCOPE} The theme snapshot request failed; the built-in templates are used`,
      outcome.error,
    );
    setFailed(isThemeSnapshotRejected(outcome.error));
    return;
  }

  setPublished(outcome.result);
}

/** A language the publication has no file for is served in the store default: asking again would get the same. */
function isForOtherContext(
  outcome: OutcomeType,
  context: IThemeSnapshotContext,
): outcome is { result: IPublishedTheme } {
  return (
    "result" in outcome &&
    !!outcome.result &&
    (outcome.result.storeId !== context.storeId || !isThemeForLanguage(outcome.result, context.cultureName))
  );
}

async function readOutcome(request: IThemeSnapshotRequest): Promise<OutcomeType> {
  try {
    const { cultureName, permalink } = request.variables;
    return { result: readThemeSnapshotResponse(await request.response, cultureName, permalink) };
  } catch (error) {
    return { error };
  }
}
