import { createGlobalState } from "@vueuse/core";
import { defaults } from "lodash-es";
import { shallowRef } from "vue";
import { Logger } from "@/core/utilities/logger";
import { COLLECTED_EVENTS, DEBUG_PREFIX, EVENT_NAME_PATTERN, SERVER_EVENT_NAMES } from "./constants";
import type { CaptureType } from "./types";
import type { AnalyticsEventMapType, AnalyticsEventNameType, TrackerEventsType } from "@/core/types/analytics";
import type { ShallowRef } from "vue";

/** `true` while events may be collected. */
export type CollectionGateType = () => boolean;

/** The bus events a collected event is sent for, each turning the event's arguments into its properties. */
export type BusEventPropertiesType = {
  [K in AnalyticsEventNameType]?: (...args: AnalyticsEventMapType[K]) => Record<string, unknown> | undefined;
};

type PropertiesMapperType = (...args: unknown[]) => Record<string, unknown> | undefined;

type CollectionStateType = {
  eventNames: Set<string>;
  trackerEvents: TrackerEventsType;
  gates: ShallowRef<readonly CollectionGateType[]>;
  capture?: CaptureType;
};

const useCollection = createGlobalState((): CollectionStateType => ({
  eventNames: new Set(COLLECTED_EVENTS),
  trackerEvents: {},
  gates: shallowRef<readonly CollectionGateType[]>([]),
}));

/** A `busEvents` handler replaces the module's own; a name the backend drops or refuses is ignored with a warning. */
export function registerCollectedEvent(name: string, busEvents: BusEventPropertiesType = {}): void {
  if (!EVENT_NAME_PATTERN.test(name)) {
    Logger.warn(DEBUG_PREFIX, `"${name}" is not collected: the backend accepts no such event name`);
    return;
  }

  if (SERVER_EVENT_NAMES.has(name)) {
    Logger.warn(DEBUG_PREFIX, `"${name}" is not collected: the platform records it itself`);
    return;
  }

  const state = useCollection();
  state.eventNames.add(name);

  const mappers = Object.entries(busEvents) as [AnalyticsEventNameType, PropertiesMapperType][];
  for (const [busEvent, toProperties] of mappers) {
    state.trackerEvents[busEvent] = (...args: unknown[]) => state.capture?.(name, toProperties(...args));
  }
}

/** Asked on every event, so a reactive gate needs no reload; what happens while it is closed is dropped, not held. */
export function registerCollectionGate(gate: CollectionGateType): () => void {
  const { gates } = useCollection();
  gates.value = [...gates.value, gate];

  return () => {
    gates.value = gates.value.filter((registered) => registered !== gate);
  };
}

export function isCollectedEvent(name: string): boolean {
  return useCollection().eventNames.has(name);
}

export function isCollecting(): boolean {
  return useCollection().gates.value.every((gate) => {
    try {
      return gate();
    } catch (e) {
      // Closed: a gate keeps out what must not be recorded, and a broken one must not let it through.
      Logger.error(DEBUG_PREFIX, "collection gate failed", e);
      return false;
    }
  });
}

/** The tracker's events: `events` under the handlers registered for the same bus events, now or later. */
export function attachTrackerEvents(capture: CaptureType, events: TrackerEventsType): TrackerEventsType {
  const state = useCollection();
  state.capture = capture;

  return defaults(state.trackerEvents, events);
}
