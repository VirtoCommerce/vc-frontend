# Analytics Module

Sends storefront events to the platform's own analytics event store (the `VirtoCommerce.Analytics` backend module).
It is one more tracker on [`useAnalytics`](../../core/composables/useAnalytics/README.md), next to
[Google Analytics](../google-analytics/README.md): the call sites stay as they are, and no third-party service takes
part. The platform adds what it knows itself (sign-ins, registrations, orders) to the same store.

## Configuration

Store-level settings of the `VirtoCommerce.Analytics` module:

| Setting                      | Value                                             |
| ---------------------------- | ------------------------------------------------- |
| `Analytics.Enabled`          | `true` to register the tracker                    |
| `Analytics.CollectAnonymous` | `true` to also send events of signed-out visitors |

Nothing runs in development mode (`IS_DEVELOPMENT`), the same rule as the analytics bus itself. To see events locally:
`yarn build-only && yarn preview` against a backend where the module is installed and enabled.

## Events

Event and property names are the GA4 ones of the mapping in
[`core/utilities/analytics/events.ts`](../../core/utilities/analytics/events.ts). This version sends
([`constants.ts`](./constants.ts), `COLLECTED_EVENTS`):

| Event                 | When                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------ |
| `session_start`       | A tab's session begins, and again once the visitor signs in or switches organization |
| `$pageview`           | After every router navigation, with `route_name` and `page_type`                     |
| `search`              | A search submitted from the search bar                                               |
| `view_search_results` | A page of search results loaded, with `results_count` and `results_page`             |
| `view_item`           | A product page shown                                                                 |
| `add_to_cart`         | Products added to the cart                                                           |
| `update_cart_item`    | The quantity of a cart line changed                                                  |

`login` is not sent: the platform records every sign-in attempt itself, failed ones with their reason, and sees what
the browser cannot (a sign-in on someone's behalf).

`search` reports the count of the search bar's dropdown, which may belong to an earlier keystroke. The number of
results a search really gave is `results_count` of `view_search_results` with `results_page` 1.

`page_type` ([`page-type.ts`](./page-type.ts)) is the route name in snake_case for a named route, `home` for the root,
and for a URL served by the slug matcher what its slug resolves to (`product`, `category`, `catalog`, `brand`, …). That
lookup uses the matcher's own cached query, so it is usually the request the page sends anyway. A page the slug does
not describe — a page-builder or an internal page, or a URL that leads nowhere — is sent without a `page_type`.

A page view is sent for every navigation, a change of the query string included, so paging or filtering a list
counts as a view.

## Identity and delivery

- The user, the organization and the operator are **not** sent as identity: the backend takes them from the token.
  Each event only states who the browser believed was signed in when the action happened, and the backend drops an
  event whose user or organization differs from the token (the session changed before the batch left).
- Events are queued ([`composables/useAnalyticsQueue.ts`](./composables/useAnalyticsQueue.ts)) and sent in one
  request a second later, or at once when the page is hidden or left. Every event carries its own id, so a retried
  request is stored once. A failed request is offered once more and then dropped.
- A session ([`session.ts`](./session.ts)) lives in the tab's session storage, so it survives the reload a sign-in
  makes; with storage blocked it lives as long as the page. How the visit started — landing page, external referrer
  (origin and path only), `utm_*` — is read once, on the landing page, and travels in the `context` of every event,
  together with the page path, the language and the screen size.
- A path is stored without its query string. A route with parameters of its own is stored as its pattern
  ([`page-path.ts`](./page-path.ts)): `/shared-list/:sharingKey` carries a key that opens the list. Catalog and
  content URLs are stored as they are.
- The backend drops an event whose properties are over 16 KB, so a longer one is sent without its `items` list and
  keeps its totals.
- `search_term` is what the visitor typed, as it was typed.

## Adding an event

1. The event must be on the bus: see "Extending with Custom Events" in the `useAnalytics` README.
2. Map it in `createAnalyticsEvents`. Google Analytics keeps its own mapping in its module.
3. Add the name to `COLLECTED_EVENTS`. A new name needs nothing on the backend unless the store limits
   `Analytics.AllowedEvents`.

## Extending from outside the module

Another module or a fork changes what is collected through two functions of [`collection.ts`](./collection.ts),
exported from the module's `index.ts`. Both may be called before or after `init`, and do nothing while the module is
off.

### More events: `registerCollectedEvent`

Collects one more event name. The bus events in the second argument send it, each turning its arguments into the
event's properties; a name the mapping already sends (`view_item_list`, `begin_checkout`, …) needs none. A handler for
a bus event replaces the module's own.

```ts
import { registerCollectedEvent } from "@/modules/analytics";

// `requestQuote` is a custom bus event: see "Extending with Custom Events" in the `useAnalytics` README.
registerCollectedEvent("quote_requested", {
  requestQuote: (quote) => ({ quote_id: quote.id, items_count: quote.items.length }),
});
```

The backend drops a name that does not match `^\$?[a-z][a-z0-9_]{0,62}$`, and refuses from a browser the events the
platform records itself (`SERVER_EVENT_NAMES` in [`constants.ts`](./constants.ts): sign-ins, sign-outs, registrations,
order and payment changes). Such a name registers nothing and is logged as a warning. Properties over the size limit
are shortened as for any other event.

### A condition: `registerCollectionGate`

While any registered gate returns `false`, nothing is queued or sent, the session start and page views included. The
events of that time are dropped, not sent later. The gate is asked whenever an event happens, so one that reads
reactive state takes effect without a reload; a gate that throws counts as closed. A session the gate kept closed
starts when it opens, with how the visit began read on its landing page, the way a visit that begins signed out starts
again at sign-in. The function returned removes the gate.

```ts
import { registerCollectionGate } from "@/modules/analytics";

const { isAuthenticated, user } = useUser();
registerCollectionGate(() => isAuthenticated.value && hasAcceptedCurrentTerms(user.value));
```
