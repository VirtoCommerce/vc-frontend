import type { CustomerIdentityType } from "./identity";
import type { AnalyticsEventMapType, AnalyticsEventNameType } from "@/core/types/analytics";
import type { LocationQuery } from "vue-router";

export type VisitedPageType = { path: string; query: LocationQuery };

/** Who acted, when and on which page: read as the action happens, since its event can be captured later. */
export type MomentType = {
  identity: CustomerIdentityType | undefined;
  occurredDate: Date;
  page: VisitedPageType;
};

/** Without a moment, the action happens now. */
export type CaptureType = (eventName: string, properties?: Record<string, unknown>, moment?: MomentType) => void;

/** For an action whose event is complete only later: what it returns captures that event as of the moment. */
export type ReserveType = (moment: MomentType) => CaptureReservedType | undefined;
export type CaptureReservedType = (eventName: string, properties?: Record<string, unknown>) => void;

export type CollectionGateType = () => boolean;

export type BusEventPropertiesType = {
  [K in AnalyticsEventNameType]?: (...args: AnalyticsEventMapType[K]) => Record<string, unknown> | undefined;
};

export type ExtraEventsType = Record<string, BusEventPropertiesType>;

export type InitOptionsType = {
  extraEvents?: ExtraEventsType;
  gates?: readonly CollectionGateType[];
};
