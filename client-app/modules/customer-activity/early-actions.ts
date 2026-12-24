import { useAnalytics } from "@/core/composables/useAnalytics";
import { MAX_EARLY_ACTIONS, TRACKER_NAME } from "./constants";
import { createCollectionGate } from "./gates";
import { readMoment } from "./moment";
import { onTrackingReset } from "./reset";
import { onPageShown } from "./visited-page";
import type { InitOptionsType, MomentType } from "./types";
import type { TrackerEventsType, TrackerType } from "@/core/types/analytics";
import type { RouteLocationNormalizedGeneric, Router } from "vue-router";

type ActionType = { busEvent: string; args: unknown[] } | { viewed: RouteLocationNormalizedGeneric };

export type EarlyActionType = ActionType & { moment: MomentType };

/** Gives the bus the tracker's own handlers and returns what was recorded until then. */
export type TakeOverType = (events: TrackerEventsType) => EarlyActionType[];

/**
 * Joins the bus and the router at once, as neither keeps a history, and records what happens until the tracker's chunk
 * takes over. The first navigation is recorded too, so call it before the router is installed.
 */
export function recordEarlyActions(router: Router, gates: InitOptionsType["gates"]): TakeOverType {
  const isCollecting = createCollectionGate(gates);
  let recorded: EarlyActionType[] = [];

  function record(action: ActionType): void {
    if (recorded.length < MAX_EARLY_ACTIONS && isCollecting()) {
      recorded.push({ ...action, moment: readMoment(router.currentRoute.value) });
    }
  }

  const tracker: TrackerType = {
    meta: { name: TRACKER_NAME },
    // Any event: the tracker knows which ones are collected, and drops the rest.
    events: new Proxy<TrackerEventsType>(
      {},
      {
        get:
          (_events, busEvent) =>
          (...args: unknown[]) =>
            record({ busEvent: String(busEvent), args }),
      },
    ),
  };

  const stopRecordingViews = onPageShown(router, (route) => record({ viewed: route }));

  useAnalytics().addTracker(tracker);
  onTrackingReset(() => {
    recorded = [];
  });

  return (events) => {
    const actions = recorded;

    recorded = [];
    tracker.events = events;
    stopRecordingViews();

    return actions;
  };
}
