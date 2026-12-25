import { Logger } from "@/core/utilities/logger";
import { DEBUG_PREFIX, MAX_PATH_LENGTH, MAX_UTM_VALUE_LENGTH } from "./constants";
import type { VisitedPageType } from "./types";
import type { LocationQuery } from "vue-router";

export const CAMPAIGN_FIELDS = ["source", "medium", "campaign", "term", "content"] as const;

/** Under the parameter names of GA4's `campaign_details`; in an address each has the prefix `utm_`. */
export type CampaignType = { [K in (typeof CAMPAIGN_FIELDS)[number]]?: string };

/** How a page was reached. Known to the page only, until a session begins with it. */
export type ArrivalType = { path: string; campaign: CampaignType; referrer?: string; isReopened: boolean };

// A bidi mark or a zero-width space would make `google` a second source; the backend stores U+2028/U+2029 as six characters.
const UNPRINTABLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/** Of a page load. A page opened again keeps the referrer it was first opened with, which the session before has. */
export function readArrival({ path, query }: VisitedPageType, hadSession: boolean): ArrivalType {
  const isReopened = isPageReopened();

  return {
    path,
    campaign: readCampaign(query),
    referrer: hadSession && isReopened ? undefined : getExternalReferrer(),
    isReopened,
  };
}

export function readCampaign(query: LocationQuery): CampaignType {
  const campaign: CampaignType = {};

  for (const field of CAMPAIGN_FIELDS) {
    const value = readValue(query[`utm_${field}`]);

    if (value) {
      campaign[field] = value;
    }
  }

  // What GA4 makes of a click on a Google ad that nobody tagged by hand.
  return !campaign.source && readValue(query.gclid) ? { ...campaign, source: "google", medium: "cpc" } : campaign;
}

function readValue(value: LocationQuery[string] | undefined): string | undefined {
  for (const candidate of Array.isArray(value) ? value : [value]) {
    const cleaned = (candidate ?? "").replace(UNPRINTABLE_CHARACTERS, "").trim();

    if (cleaned) {
      return cleaned.slice(0, MAX_UTM_VALUE_LENGTH).trimEnd();
    }
  }

  return undefined;
}

function isPageReopened(): boolean {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];

  return navigation?.type === "reload" || navigation?.type === "back_forward";
}

/** Origin and path only: a query string of another site is not ours to store. */
function getExternalReferrer(): string | undefined {
  if (!document.referrer) {
    return undefined;
  }

  try {
    const referrer = new URL(document.referrer);

    if (referrer.origin === location.origin) {
      return undefined;
    }

    return `${referrer.origin}${referrer.pathname}`.slice(0, MAX_PATH_LENGTH);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "referrer not read", e);
    return undefined;
  }
}
