import type { AnalyticsEventMapType, AnalyticsEventNameType } from "@/core/types/analytics";
import type { LocationQuery } from "vue-router";

export type VisitedPageType = { path: string; query: LocationQuery };

/** Where and when the action happened, for a caller that reports it later than it happened. */
export type CaptureOptionsType = { page?: VisitedPageType; occurredDate?: Date };

export type CaptureType = (
  eventName: string,
  properties?: Record<string, unknown>,
  options?: CaptureOptionsType,
) => void;

export type CollectionGateType = () => boolean;

export type BusEventPropertiesType = {
  [K in AnalyticsEventNameType]?: (...args: AnalyticsEventMapType[K]) => Record<string, unknown> | undefined;
};

export type ExtraEventsType = Record<string, BusEventPropertiesType>;

export type InitOptionsType = {
  extraEvents?: ExtraEventsType;
  gates?: readonly CollectionGateType[];
};
