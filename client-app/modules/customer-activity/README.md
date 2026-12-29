# Customer Activity Module

Sends storefront events to the platform's own event store, the `VirtoCommerce.CustomerActivity` module. It is one more
tracker on the analytics bus ([`useAnalytics`](../../core/composables/useAnalytics/README.md)), next to
[Google Analytics](../google-analytics/README.md): what the storefront reports there goes to both, and no third-party
service takes part. The platform adds what it knows itself (sign-ins, registrations, orders, payments) to the same store.

What was decided and why is in the [design spec](./specs/VCST-7003-customer-activity-tracker/2026-12-24-customer-activity-tracker-design.md).

## Configuration

Store-level settings of the `VirtoCommerce.CustomerActivity` module:

| Setting                                  | Value                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| `CustomerActivity.Enabled`               | `true` to register the tracker                                                              |
| `CustomerActivity.CollectAnonymous`      | `true` to also send events of signed-out visitors (see [Browser storage](#browser-storage)) |
| `CustomerActivity.SessionTimeoutMinutes` | Minutes without activity that end a visit, 30 by default; 0 or less for no timeout          |

A `CustomerActivity.SessionTimeoutMinutes` that is missing, as on a backend older than the setting, or not a number
counts as 30. It is read at every event, from the settings the page was loaded with. With no timeout, a pause never ends
a visit, nor does closing the browser: only what else is listed under [Sessions](#sessions) does.

Nothing is collected or sent in development mode (`IS_DEVELOPMENT`), the same rule as the analytics bus itself; with
`CustomerActivity.Enabled` on, only the `init` options are checked there (see `extraEvents`). To see events locally:
`yarn build-only && yarn preview` against a backend where the module is installed and enabled.

## Events

Event and property names are the GA4 ones of the mapping in [`events.ts`](./events.ts). This version sends what
`COLLECTED_EVENTS` in [`constants.ts`](./constants.ts) lists, and an event taken off the list is not sent, the first
three below, which the tracker makes itself, included:

| Event                 | When                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------- |
| `session_start`       | A session begins, and again as its guest signs in                                        |
| `campaign_details`    | A page load inside a session that goes on brought a campaign: see [Sessions](#sessions)  |
| `$pageview`           | A page shown, with its `route_name` and `page_type`                                      |
| `search`              | A search submitted from the search bar, or a barcode scanned                             |
| `view_search_results` | A page of search results loaded, with `results_count` and `results_page`                 |
| `view_item`           | A product page shown                                                                     |
| `add_to_cart`         | Products added to the cart                                                               |
| `update_cart_item`    | The quantity of a cart line changed                                                      |
| `remove_from_cart`    | Lines removed on the cart page                                                           |
| `clear_cart`          | The cart emptied at once, or by removing its last lines, then next to `remove_from_cart` |
| `begin_checkout`      | The checkout made ready, which can be the opening of the cart page: see below            |

The `price` of an item is what one unit is sold for, `discount` what was taken off its list price, and `value` the sum
of `price` times `quantity` over the event's `items`, without shipping and tax, as GA4 defines them. So the `value` of
`clear_cart` and `begin_checkout` is not the cart's total or its subtotal, which is before discounts, but the placed
prices of the lines in the event, for `begin_checkout` those selected for checkout. For one product added to the cart it
is the price the page showed, without a discount the cart gives for the quantity.

A `value` is in the `currency` of its event: that of the lines when they all share one, as products paid in points do,
and otherwise the page's or the cart's, with only the lines in it summed. `purchase` and `place_order`, when a store
collects them, are always in the order's. Every line keeps its own `currency` in `items`. The storefront does not ask
for the currency of a price in the lists of saved, for-later and recently viewed products, so a product added to the
cart from one of these counts as in the currency of the page, points included.

A sum that is not known is left out. A whole list added at once (a shopping list, the products saved for later) reaches
the analytics bus without quantities, so that `add_to_cart` has no `value` and its `items` no `quantity`. A product
without a price has no `price` either, and no `value`: the platform gives such a product 0 for both its list price and
its price, and that is what the module goes by. A product given away has a list price, and counts as 0. A line already
in the cart or in an order counts with the price it has there, 0 included.

`add_to_cart` counts only what the cart took, known by its answer: a product counts when the cart has more of it than
before the request, so one it refused is left out, also when it was in the cart already, and an addition whose request
failed sends nothing. Of the products saved for later, the event has the quantity the cart took, which is the saved one.
Of the products of a loyalty mission each is told by itself, whatever became of the others. Quick changes of a quantity
in a list of products go in one request, so they are one event, with what the cart had before the first of them.

A reorder sends an `add_to_cart` with `source_block` `reorder`: from the list of orders and from the purchased products
with today's prices and the quantities; from the page of an order as a whole list is, without quantities, and without
prices, since that page knows only what was paid then. Moving a line between the cart and the products saved for later on the cart page sends no event.

**`begin_checkout` alone is no sign of an intent to check out.** With the checkout on the cart page, which is the theme's
default (`checkout_multistep_enabled` off) and the case of an external checkout, the storefront sends it every time the
cart page is opened. Only with a checkout of several steps does it mean that the visitor went on to the first of them.

`login` is not sent: the platform records sign-ins of storefront accounts itself, failed ones with their reason, and
sees what the browser cannot (a sign-in on someone's behalf).

From the search bar, `search` reports the count of the bar's dropdown, which may belong to an earlier keystroke; the
number of results such a search really gave is `results_count` of `view_search_results` with `results_page` 1. A
barcode scan looked up by exact match (a store with barcode search fields set) sends `search` from the results page,
with the scanned code and the number of products it found; without those fields, a scan is a search bar search.

So a report of the searches that found nothing counts `view_search_results` with `results_count` 0 and `results_page` 1,
not `search` with `items_count` 0. A barcode looked up by exact match has no `view_search_results`: its `search` is the
only event of it, and there `items_count` is the number found.

`page_type` ([`page-type.ts`](./page-type.ts)) is the route name in snake_case for a named route, `home` for the root,
and for a URL served by the slug matcher what its slug resolves to (`product`, `category`, `catalog`, `brand`, …). That
lookup uses the matcher's own cached query, so it is usually the request the page sends anyway. A page the slug does
not describe — a page-builder or an internal page, or a URL that leads nowhere — is sent without a `page_type`, and so
is a slug page left, or hidden, before the lookup answers: its view does not wait, or it would be lost with the tab.

A page view is sent for every navigation, a change of the query string included, so paging or filtering a list
counts as a view. A jump to an anchor of the page, which changes nothing but the hash, does not
([`visited-page.ts`](./visited-page.ts)).

## Sessions

A session is one visit in one browser, by one visitor ([`session.ts`](./session.ts)). All tabs share it, as they share
the cookie GA4 keeps its session in: it is kept in local storage and read at every event, so a product or a cart opened
in a new tab stays in the visit, and activity in any tab keeps it alive. With storage blocked or full, each tab has one
of its own that lasts no longer than the page. It goes on or ends as follows:

| What happens                                                 | Session |
| ------------------------------------------------------------ | ------- |
| The page is reloaded, or another tab opened                  | Goes on |
| A guest signs in                                             | Goes on |
| A signed-in user signs out, or their sign-in expires         | New     |
| Another user takes over                                      | New     |
| The user acts for another organization                       | New     |
| Someone signs in on a user's behalf, or goes back from it    | New     |
| Another operator signs in on the same user's behalf          | New     |
| A pause longer than `CustomerActivity.SessionTimeoutMinutes` | New     |

- An operator's sign-in on a user's behalf never goes on with the session it was started from, a guest's included, so
  what the operator did signed out is not taken for the customer's. The user's own session and that of each operator on
  their behalf are separate ones.
- The pause is counted from the last collected event of any tab: moving the mouse or scrolling does not end it, nor does
  an event that is dropped, except those of a signed-out visitor in a store that does not collect them (see below). An
  order that names its session counts as an event: see [Orders](#orders). There is no timer: the pause is noticed at the
  next event or page load. A gap that is longer than the timeout the other way, after the computer's clock was set back,
  ends the session too.
- A tab can go on showing a visitor who is not there any more: another tab signed somebody in, or found a sign-in
  expired. Such a tab records nothing until it learns who is there, by a reload or by the storefront's own refresh of
  the user. It knows by the session: at a page load and at every change of its user a tab ends a session that is not
  open to that user, so a session of somebody else found later is another tab's. With no session stored, as after a
  sign-in that expired behind a closed gate, it cannot know; the backend then drops what it sends for a user the token
  does not name. Nor can a tab tell which of two is the stale one: when a page that loads late, with the answer from
  before a sign-in or a sign-out, takes or ends the session, it is the visitor's own tab that records nothing until it
  is reloaded. Two tabs that start a session in the same instant each send a `session_start`, and both go on with the
  one stored last.
- How the visit started — landing page, external referrer (origin and path only), `utm_*` — is read once per session and
  travels in the `context` of every event, together with the page path, the language and the screen size. It is read
  from the address the page was loaded at. The tracker starts after the first navigation, so the landing page resolves
  against every route, those of modules and plugins included; a guard that redirects the first navigation (to sign-in,
  in a store closed to guests) does not replace it.
- A new session reads it again. On a page already open that is the page of the event and the `utm_*` its address still
  has, with no referrer: the browser's is the site the visit before came from. On a page load it is the address loaded
  and the referrer, which is left out only when the page was reloaded or reached with the back or forward button and the
  browser had a session already.
- A later arrival through another campaign link does not end a session, which keeps its landing page, referrer and
  `utm_*`. The page load that brings the campaign sends one `campaign_details` with the campaign as `source`, `medium`,
  `campaign`, `term` and `content`, and the page it was loaded at as the path of its `context`. The load that started
  the session sends none, nor does one that was a reload or the back or forward button, nor one with the campaign told
  last: a sign-in that leads back to the page, the same link opened twice, a second click on the same ad. A later
  arrival from another site without a campaign is recorded nowhere.
- An address with a `gclid` and no `utm_source` counts as source `google` and medium `cpc`, in a session and in
  `campaign_details` alike. This is an inference: Google adds that parameter to a click on an ad. The click id itself is
  not stored.
- In a store that does not collect signed-out visitors, how their visit started is kept in the session all the same, and
  their events keep it alive without being sent, so an account signed in to within the visit has the visit's campaign. A
  later campaign that arrives while they are signed out is told only if the sign-in leads back to its page.
- `session_start` is sent as a session begins, and again under the same id as its guest signs in, so a visit is counted
  by its session id, not by `session_start`. While the visitor's events are not collected, it goes with the first event
  that is. What was queued before a pause ended the session is sent under the old id.
- A `session_start` counts as delivered only once its request is answered. When the request and its retry are lost, it
  goes again with the next event of the session, and when a page is left before the answer comes, the next page sends it
  again. Its event id is made of the session id, so one that did arrive is stored once.

## Orders

The platform records orders and payments itself, from what it saved, and cannot see the visit that led to an order. So
the storefront names it: the request that creates an order from the cart, the `CreateOrderFromCart` mutation, carries the
session id in the header `X-Customer-Activity-Session` ([`order-session.ts`](./order-session.ts)). The platform puts it
on the `order_created` event, provided that the user of the request is the order's buyer and no operator is signed in
on the buyer's behalf.

- No other request carries it. Payments, cancellations and later changes of an order have the store id and the order id,
  and join the visit through `order_created`. An order placed by the approval of a quote has no session.
- The header is there only when an event of that moment would be collected, under the same rules: the store has the
  module on, the tracker's chunk is loaded, every gate is open, the visitor is signed in or the store collects
  signed-out ones, and the tab does not show somebody who left. The GraphQL endpoint has to be on the storefront's own
  origin, as it is in the theme, or on one the deployment allows: see
  [`sessionHeaderOrigins`](#sessionheaderorigins). Otherwise the order is placed without the header, and its
  `order_created` has no session.
- The order never waits for the tracker, nor fails with it. The session is read in the browser as the request is handed
  over to be sent, and a failure to read it leaves the header out. If the request then waits for a new token, what
  changes meanwhile does not change its header.
- The value is the session an event of that moment has. After a pause longer than the timeout that is a new one, which
  begins with the order and has a `session_start` of its own.
- Only the session id is sent: no guest id, no page. A guest's order joins the guest's browsing through it, as the events
  of the session carry the guest's `anonymousId`. On the order's own events, that field is the platform's guest id.
- A fork that sends `createOrderFromCart` under an operation name of its own adds the name to `ORDER_OPERATIONS`.
- A proxy or a CDN that passes on only the headers it knows has to know this one, or the session is lost on the way.

## Identity and delivery

- The user, their member (the contact), the organization and the operator are **not** sent as identity: the backend
  takes them from the token. Each event only states who the browser believed was signed in when the action happened,
  and the backend drops an event whose user or organization differs from the token (the session changed before the
  batch left). The tracker drops one itself, a retry included, once the page knows that somebody else is there: another
  user or organization, or an operator on the user's behalf. The backend cannot see the last of these, as the user and
  the organization stay the same. So a request that leaves after the token changed and before the page knows, from a
  second tab for one, records a customer's event as the operator's, or the other way round. An event captured later than it happened, as the view of a page that waits for its `page_type`, is
  recorded as of the moment it happened: with the session and the guest id of that moment, though a new session or
  another guest may have come meanwhile. It is dropped if somebody else is there by then.
- A signed-out visitor's events carry, as `anonymousId`, an id of the tracker's own
  ([`anonymous-id.ts`](./anonymous-id.ts)): `ca_` and a random UUID, so it is not taken for an id of the platform. It is
  made with the first event collected from a signed-out visitor and kept in local storage, so with
  `CustomerActivity.CollectAnonymous` on, a guest's visits from one browser can be linked, also after the browser was
  closed. With the setting off or a gate closed, none is made or stored; with the setting off, one stored before is
  removed, while a gate that closes leaves it stored and unused.
- That id is reset while someone is signed in, and when a guest finds a session that was a user's, so the guest after a
  sign-out or an expired sign-in gets a new one. The visit in which a guest signs in keeps its session, and through it
  the account can be linked to that guest's earlier visits. With local storage unavailable the id lasts as long as the
  page. The backend stores it as reported and never takes it as an identity.
- The module looks after that id while it runs. In a store with the module off, or on a page where its chunk did not
  load, a sign-in and a sign-out pass unnoticed, and the guest after them has the id of the guest before.
- The guest id of the theme (local storage `user-id`), which the platform puts on a guest's cart and order, is not
  sent: after a sign-in that expired it is the id of the account last signed in on this browser. So a guest's browsing
  joins the guest's order by the session, not by that id: see [Orders](#orders).
- The tracker is a chunk of its own, loaded only for a store with the module on. What happens before it is there — bus
  events and page views — is recorded from the start ([`early-actions.ts`](./early-actions.ts)), up to 50 actions, and
  handed over with its own time, page and visitor. The gates are asked both then and at the hand-over. When the chunk
  cannot be loaded, it is dropped.
- Events are queued ([`composables/useActivityQueue.ts`](./composables/useActivityQueue.ts)) and sent a second later,
  or at once when the page is hidden or left: in one request, or in one for each session and `anonymousId` among them,
  since a request names one of each: those the event was captured with, though there may be others by then. Every event
  carries its own id, so a retried request is stored once. A failed request is offered once more and then dropped.
- Only the request sent as the page is hidden or left uses `keepalive`, so it can outlive the page. A browser refuses
  a `keepalive` body over 64 KB, shared by all such requests of the page, so that request carries the queued events
  that fit in 32 KB, passing over one that does not; the rest leaves in the next requests if the page stays open.
- A path — the page's, the landing page's — is stored without its query string and hash, and cut at 512
  characters, as is the referrer (each `utm_*` value at 128): the backend drops an event whose context is over 4 KB.
  A route with parameters of its own is stored as its pattern ([`visited-page.ts`](./visited-page.ts)):
  `/shared-list/:sharingKey` carries a key that opens the list, `/punchout/:sessionToken` a sign-in. A URL only the
  catch-all route matches — catalog, content, a page that does not exist — is stored as it is.
- A `utm_*` value is stored without control characters, invisible formatting characters (bidi marks, zero-width
  spaces), line and paragraph separators (U+2028, U+2029) and surrounding spaces, so `google` stays one source and
  the context stays within the backend's limit; of a repeated parameter, the first value left with any text counts.
- The backend drops an event whose properties are over 16 KB, so a longer one is sent without its `items` and
  `visible_items` lists and keeps its totals; one still over the limit is dropped.
- `search_term` is what the visitor typed, as it was typed, or the code scanned.

## Browser storage

All of it is local storage, which the tabs share. The module sets no cookie and uses no session storage. Stores on one
origin share the storage too, so each key ends with the id of the store, and a visitor of two stores has a session and a
guest id in each, as GA4 has a session cookie for each property.

| Key                                             | What it keeps                                                                                                                                                                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vc-customer-activity-session:<store id>`       | The session: its id, the time of its last event, landing page, referrer, `utm_*`, the campaign told last, the ids of the user and organization it belongs to, and the user name of an operator who acts for them |
| `vc-customer-activity-session-start:<store id>` | The event id of the last `session_start` delivered                                                                                                                                                               |
| `vc-customer-activity-anonymous-id:<store id>`  | The id of a signed-out visitor                                                                                                                                                                                   |

The user, the organization, the operator's name and the campaign told last leave the browser with no session: they are
only compared.

The first key is written for every visitor of a store with `CustomerActivity.Enabled` on, also for a signed-out one
while `CustomerActivity.CollectAnonymous` is off: nothing of theirs is sent while they are signed out, but their landing
page, referrer and `utm_*` stay in the browser until the next session replaces them, and go with the account's events if
they sign in within the visit. Where that needs a consent, it needs a gate: the theme has no consent banner and passes
none, so a store adds its own (see [`gates`](#gates)).

While a gate is closed, nothing is written to any of them. How the visit started is kept on the page instead, for as long
as the page is open, and the first event collected once the gate opens takes it along. What the module does do with a
closed gate is look at the stored session at a page load and when the user changes, and remove it when it belongs to
somebody else than who is there now, as it removes the guest id while someone is signed in.

**A visitor who refuses, or takes a consent back.** A gate only answers yes or no, so a refusal looks the same as a
question not answered yet, and the module deletes nothing because of it: it stops writing, as GA4 stops reading and
writing its cookies when its storage consent is denied. A fork with a consent gate calls `resetTracking()` as well:

```ts
import { resetTracking } from "@/modules/customer-activity";

hasAnalyticsConsent.value = false; // what the gate reads
resetTracking();
```

It removes the store's three keys, and drops what the page still holds: the events queued, a page view that waits for
its `page_type`, the retry of a request, and what was recorded before the tracker's chunk was there. None of it is sent,
also when the gate opens again. Close the gate first, or the next event starts a session and writes the keys anew. Two
things it cannot do: call back a request already on its way, and empty the queue of another tab. That one sends nothing
while its gate is closed, so a gate has to read a consent all tabs share. How the visit started goes with the session. If
the visitor agrees again, the next session starts as one on a page already open: see [Sessions](#sessions). Only if none
had started on this page load does it stay on the page, as with any closed gate.

**The price of writing nothing before consent.** A visitor who agrees on the page they landed on, or later without a page
load, keeps the campaign of their visit. One who first reloads, signs in with a reload or opens a product in a new tab
does not: the session begins with the page load on which they agreed. GA4, with nothing stored before its consent, pays
the same.

## Differences from GA4

The rules follow GA4 where it has one. Where the numbers of the two differ, it is mostly because of these:

- The theme's [Google Analytics](../google-analytics/README.md) module has a mapping of its own: see
  [Two mappings](#two-mappings). There the `value` of `view_cart`, `clear_cart` and `begin_checkout` is the cart's total, and the `price` of
  a product or a cart line its list price.
- A session also ends at a sign-out, an expired sign-in, a sign-in on someone's behalf and a change of user or
  organization. In GA4 only a pause ends it.
- The guest id is reset at a sign-in and a sign-out. GA4 keeps its client id through both.
- Each store has a guest id of its own. GA4 has one client id for all properties of a site.
- A visit in which a guest signs in has two `session_start` events under one session id: count sessions by the id.
- A changed quantity is an `update_cart_item`, which GA4 does not have. A line removed by setting its quantity to 0 is
  one with `new_quantity` 0, not a `remove_from_cart`.
- A whole list added to the cart carries no `value`, nor does a reorder from the page of an order.
- A jump to an anchor of a page is no page view. GA4 is documented to send one for any change of the browser's history.
- `begin_checkout` can fire when the cart is opened: see [Events](#events).
- An order is recorded by the platform, and one placed from the cart joins the visit by its session id: see
  [Orders](#orders). GA4 is told of a purchase by the browser.

## Two mappings

[`events.ts`](./events.ts) and [`items.ts`](./items.ts) began as a copy of the mapping of the
[Google Analytics](../google-analytics/README.md) module, and the copy is on purpose. Projects change that mapping in
their forks to fit their reports, so moving it to a shared place would give each of them a merge conflict, and a change
made for GA would then change the platform's own store unnoticed. The two differ by now as well: this one never sends a
sum it does not know, and counts a line at the price it is sold for.

## Adding an event

1. The event must be on the bus: see "Extending with Custom Events" in the `useAnalytics` README.
2. In [`events.ts`](./events.ts), add its name to `AnalyticsEventSnakeNameType` and to `MAPPED_EVENT_NAMES`, and map it
   in `createAnalyticsEvents`. Google Analytics keeps [a mapping of its own](#two-mappings).
3. Add the name to `COLLECTED_EVENTS`. A new name needs nothing on the backend unless the store limits
   `CustomerActivity.AllowedEvents`.

## Extending: `init` options

`init(router, options)` takes what to collect besides the module's own events, when to collect nothing, and which other
origins may be sent the session of an order. `app-runner.ts` calls it, so the options are passed there, by the product or
by a fork that edits that call. The extra events are taken when the tracker starts, after the first navigation. The gates
are asked from `init` on.

```ts
initCustomerActivity(router, {
  extraEvents: ({ productToAnalyticsItem }) => ({
    // Sent by the module's own mapping already, so it needs no handler: listing it starts collecting it.
    view_cart: {},
    // `requestSample` is a custom bus event: see "Extending with Custom Events" in the `useAnalytics` README.
    sample_requested: {
      requestSample: (product) => ({ items: [productToAnalyticsItem(product)] }),
    },
  }),
  gates: [() => isAuthenticated.value && hasAcceptedCurrentTerms(user.value)],
});
```

### `extraEvents`

A function that returns the extra events, called once with the module's own mapping of a product and of a cart or order
line, `productToAnalyticsItem` and `lineItemToAnalyticsItem`, as `extendEvents` of the Google Analytics module is. When it
throws, no extra event is collected, and the module's own still are.

Each key is an event name to collect. Under it are the bus events that send it, each turning its arguments into the
event's properties. A name the mapping already sends (`view_item_list`, `view_cart`, …) needs none. Its handler
for a bus event the mapping sends it on is ignored, with a warning, so that bus event sends it once, with the mapping's
properties; a handler for another bus event is kept (`view_cart` under `placeOrder` is sent next to
`place_order`). A bus event can send several events: the module's own and every extra one kept for it are all sent,
and one whose handler throws does not stop the others.

A name is left out, with a warning, when it is not the module's to send: one that does not match
`^\$?[a-z][a-z0-9_]{0,62}$`, which the backend refuses; one the module collects itself (`COLLECTED_EVENTS`); and one
the platform records itself (`SERVER_EVENT_NAMES` in [`constants.ts`](./constants.ts): sign-ins, sign-outs,
registrations, order and payment changes), with or without a leading `$`. The backend refuses those names as well, by
exact name. A name another backend module declares as its own is unknown here: it gets no warning, and the backend
drops it. The warnings show in the browser console of `yarn dev`, where the options are checked as the app starts
while `CustomerActivity.Enabled` is on; a production build logs them nowhere.

An event whose properties are over the size limit is dropped, unless leaving out `items` and `visible_items` brings it
under the limit: no other property is shortened.

### `gates`

While any gate returns `false`, nothing is queued or sent: an event is dropped when it happens, and what was queued
before the gate closed is dropped when it would leave, a retry included. An order placed meanwhile does not name its
session. A request already on its way is not called back. A gate is asked for every event and before every request, so a
plain function works as well as one that reads reactive state, neither needs a reload, and a gate that throws counts as
closed.

The first page view happens during the first navigation, soon after `init` and before the tracker's chunk is there. A
gate that throws or answers `false` until something else has loaded, a consent script for one, costs that page view and
whatever else happened until then. It does not cost the session: one the gate kept from starting starts with the first
event collected after it opens, with how the visit started, and one stored before goes on. A campaign that a page load
brought to such a session goes with that event too, as a `campaign_details` of its time.

What stays in the browser's storage while a gate is closed, and how a fork removes it on a refusal with
`resetTracking()`, is under [Browser storage](#browser-storage).

### `sessionHeaderOrigins`

The origins, besides the storefront's own, that may be sent `X-Customer-Activity-Session` with an order (see
[Orders](#orders)). None by default. The theme needs none: it calls `/graphql` on its own origin.

It is for a fork whose `HTTP_ENDPOINT_URL` ([`consts.ts`](../../core/api/graphql/consts.ts)) is on another origin:

```ts
initCustomerActivity(router, { sessionHeaderOrigins: ["https://api.example.com"] });
```

A browser asks another origin which headers it allows (a CORS preflight), and when one is missing it does not send the
request at all: the order would not be placed. So an origin that is not listed gets the order without the header, and that
`order_created` has no session. **List an origin only once it allows the header.** Its answer to the preflight has to name
`X-Customer-Activity-Session` in `Access-Control-Allow-Headers`, in addition to the headers the storefront sends with its
requests already: `Authorization`, `Content-Type`, `apollographql-client-name`, and `X-GraphQL-Operation-Type` while
`graphql_operation_marking_enabled` is on in the theme's settings, as well as any a fork has added.

Origins are compared, that is scheme, host and port, so a path in an entry is ignored, and there are no wildcards. An
endpoint or an entry that cannot be parsed allows nothing. The endpoint looked at is `HTTP_ENDPOINT_URL`: a fork that
changes the address of requests in another place, such as the `uri` of the Apollo link, goes unnoticed here.
