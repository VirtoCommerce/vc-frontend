import type { CustomerIdentityType } from "./identity";
import type { lineItemToAnalyticsItem, productToAnalyticsItem } from "./items";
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

/** For an event that is complete only later: what it returns captures the event as of the moment. */
export type ReserveType = (eventName: string, moment: MomentType) => CaptureReservedType | undefined;
export type CaptureReservedType = (properties?: Record<string, unknown>) => void;

export type CollectionGateType = () => boolean;

export type BusEventPropertiesType = {
  [K in AnalyticsEventNameType]?: (...args: AnalyticsEventMapType[K]) => Record<string, unknown> | undefined;
};

export type ExtraEventsType = Record<string, BusEventPropertiesType>;

/** The module's own mapping, for an extra event to name a product by the same fields as the others. */
export type ItemMappersType = {
  productToAnalyticsItem: typeof productToAnalyticsItem;
  lineItemToAnalyticsItem: typeof lineItemToAnalyticsItem;
};

export type InitOptionsType = {
  extraEvents?: (mappers: ItemMappersType) => ExtraEventsType;
  gates?: readonly CollectionGateType[];
  /** Origins besides the storefront's own that allow the session header in CORS, for a GraphQL endpoint on one of them. */
  sessionHeaderOrigins?: readonly string[];
};
