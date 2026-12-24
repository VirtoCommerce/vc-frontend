export const MODULE_ID = "VirtoCommerce.CustomerActivity";
export const ENABLED_KEY = "CustomerActivity.Enabled";
export const COLLECT_ANONYMOUS_KEY = "CustomerActivity.CollectAnonymous";
export const SESSION_TIMEOUT_KEY = "CustomerActivity.SessionTimeoutMinutes";

/** The setting's own default, for a backend that does not have the setting yet. */
export const DEFAULT_SESSION_TIMEOUT_MINUTES = 30;

export const TRACKER_NAME = "customer-activity";
export const DEBUG_PREFIX = "[CustomerActivity]";

export const SESSION_STORAGE_KEY = "vc-customer-activity-session";
export const SESSION_START_STORAGE_KEY = "vc-customer-activity-session-start";

export const ANONYMOUS_ID_STORAGE_KEY = "vc-customer-activity-anonymous-id";

export const STORAGE_KEYS = [SESSION_STORAGE_KEY, SESSION_START_STORAGE_KEY, ANONYMOUS_ID_STORAGE_KEY] as const;

/** Tells the tracker's ids from the platform's, the guest id of the theme among them. */
export const ANONYMOUS_ID_PREFIX = "ca_";

export const PAGE_VIEW_EVENT = "$pageview";
export const SESSION_START_EVENT = "session_start";
export const CAMPAIGN_DETAILS_EVENT = "campaign_details";

/** Not sign-ins: the platform records them itself, with what the browser cannot see (failures, sign-ins on behalf). */
export const COLLECTED_EVENTS: ReadonlySet<string> = new Set([
  PAGE_VIEW_EVENT,
  SESSION_START_EVENT,
  CAMPAIGN_DETAILS_EVENT,
  "search",
  "view_search_results",
  "view_item",
  "add_to_cart",
  "update_cart_item",
  "remove_from_cart",
  "clear_cart",
  "begin_checkout",
]);

/** The event names the backend accepts; it drops any other without an error. */
export const EVENT_NAME_PATTERN = /^\$?[a-z][a-z0-9_]{0,62}$/;

/** Recorded by the platform itself; the backend drops them when a browser sends them. */
export const SERVER_EVENT_NAMES: ReadonlySet<string> = new Set([
  "login",
  "login_failed",
  "login_on_behalf",
  "logout",
  "user_registered",
  "order_created",
  "order_paid",
  "order_cancelled",
  "order_withdrawn",
  "order_restored",
  "order_status_changed",
  "payment_paid",
]);

/** The backend drops an event whose context is over 4 KB. */
export const MAX_PATH_LENGTH = 512;
export const MAX_UTM_VALUE_LENGTH = 128;

/** Half of the 64 KB a page's keepalive requests share, so one batch leaves room for the others in flight. */
export const MAX_KEEPALIVE_BATCH_BYTES = 32 * 1024;

/** The backend reads this many events of a request and ignores the rest. */
export const MAX_BATCH_SIZE = 50;

/**
 * What is kept until the tracker's chunk is loaded: as many as one request carries. A page gets a handful in before it,
 * and must not go on keeping them when the chunk never comes.
 */
export const MAX_EARLY_ACTIONS = 50;

/** Long enough to put the events of one navigation into one request, short enough to lose little on a closed tab. */
export const FLUSH_DELAY_MS = 1000;

/** Under the backend's limit of 16,384 characters for an event's properties. */
export const MAX_PROPERTIES_LENGTH = 16_000;

/** A failed batch is offered once more, then dropped: an unreachable backend must not grow the queue forever. */
export const MAX_SEND_ATTEMPTS = 2;
