# Customer activity tracker: first-party storefront analytics

**Status:** implemented, in review: [vc-frontend #2694](https://github.com/VirtoCommerce/vc-frontend/pull/2694).
**Ticket:** [VCST-7003](https://virtocommerce.atlassian.net/browse/VCST-7003).
**Backend:** `VirtoCommerce.CustomerActivity`, [vc-module-customer-activity #1](https://github.com/VirtoCommerce/vc-module-customer-activity/pull/1), in review.

This file says what was built, which rules it follows and why. The reference (every event, property, limit and `init`
option) is the module's [README](../../README.md).

## Intent

A store can keep its own storefront analytics in the platform. One table holds what a customer did in the browser and
what the platform saved, under one identity, so a report can follow a signed-in customer from a search to an order.

| Approach                                       | Trade-off                                                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. The platform's own event store (chosen)** | A new backend module and a tracker to maintain. Data is there at once, joins orders and accounts, and stays on the store's own servers.     |
| B. Read Google Analytics back                  | Nothing to store. But the reports lag by a day or two, and every property and environment needs its own dimensions and Google Cloud access. |
| C. A third-party product analytics service     | Ready-made charts. But customer data goes to one more company, and its identities have to be matched with the platform's.                   |

Google Analytics stays as it is, next to the new tracker.

### In scope

- Page views, searches and their result counts, product views, cart changes, the start of checkout.
- Sessions, campaigns and an id for signed-out visitors.
- Two extension points for a store: extra events and gates (consent). A way to forget a visitor.
- Corrections of what the storefront reports to every tracker (see [Shared flows](#shared-flows-corrected-at-the-source)).

### Out of scope

- Reports and charts: other modules read the table.
- Sign-ins, registrations, orders and payments: the backend records them itself.
- A consent banner: the theme has none, a store adds its own through a gate.
- An id of the search or of the cart on events, engagement time, a visit number: considered in review, left for later.

## Specification

### Requirements

| #   | Requirement                                                                                                               | Where                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1   | A store without the backend module, or with `CustomerActivity.Enabled` off, loads no tracker and sends nothing            | `index.ts`                                                  |
| 2   | What happens before the tracker's chunk is loaded is not lost: up to 50 actions, each with its own time, page and visitor | `early-actions.ts`                                          |
| 3   | Identity comes from the token. The browser only says who it believed was there, and a mismatch is dropped                 | backend, `composables/useActivityQueue.ts`                  |
| 4   | An event of one visitor never leaves as another's: not on sign-in, sign-out, a change of organization or of operator      | `composables/useActivityQueue.ts`, `session.ts`             |
| 5   | A visit ends after a pause (30 minutes by default) and at every change of buyer; a guest who signs in keeps it            | `session.ts`                                                |
| 6   | An event is stored once however often it is sent                                                                          | an id per event, `session-start.ts`                         |
| 7   | No secret in a path: a route with parameters is stored as its pattern, without query string and hash                      | `visited-page.ts`                                           |
| 8   | A closed gate means nothing collected, nothing sent, nothing written to the browser                                       | `gates.ts`                                                  |
| 9   | A withdrawn consent leaves nothing in the browser's storage and nothing waiting to be sent                                | `reset.ts`                                                  |
| 10  | A sum or a quantity that is not known is left out, never sent as 0                                                        | `events.ts`, `items.ts`                                     |
| 11  | A failure of analytics is never seen by the visitor: no toast, no error page, no blocked navigation                       | `api/graphql/mutations/pushCustomerActivityEvents/index.ts` |

### Flow

1. `app-runner.ts` calls `init(router)`. With the setting on, a recorder of under 1 KB joins the `useAnalytics` bus and
   the router, and the tracker's chunk starts to load.
2. After the first navigation the tracker takes over what was recorded, and starts or continues the session.
3. A bus event or a page view becomes one or more events of the GA4 vocabulary (`events.ts`). Each takes its session,
   visitor, time and page at the moment it happens, not at the moment it is sent.
4. The queue sends a batch a second later, or at once with `keepalive` as the page is hidden. A failed request is offered
   once more.
5. The backend checks the user and the organization against the token, adds the member and the operator, and stores the batch.

### Contract with the backend

One mutation, `pushCustomerActivityEvents`, on `/graphql`:

```graphql
input InputPushCustomerActivityEventsType {
  storeId: String!
  sessionId: String
  anonymousId: String # only for a signed-out visitor
  events: [InputCustomerActivityEventType!]! # at most 50
}

input InputCustomerActivityEventType {
  id: String! # kept on every retry
  name: String!
  occurredDate: DateTime!
  userId: String # who the browser believed was signed in
  organizationId: String
  properties: String # JSON, at most 16 KB
  context: String # JSON, at most 4 KB: page, landing page, referrer, utm_*, language, screen
}
```

Public store settings: `CustomerActivity.Enabled` (`false`), `CustomerActivity.CollectAnonymous` (`false`),
`CustomerActivity.SessionTimeoutMinutes` (`30`).

### Public surface

- `init(router, { extraEvents, gates })`, called in `app-runner.ts`.
- `resetTracking()` from `@/modules/customer-activity`: for a consent refused or withdrawn. The gate is closed first.
- Browser storage, all of it local storage: `vc-customer-activity-session`, `…-session-start` and `…-anonymous-id`, each
  with `:<store id>` at the end.

## Decisions

The starting point for how to record a visit was GA4: its readers know the model. A difference from it needs a reason.

### Architecture

| Decision                                                                | Why                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One more tracker on the `useAnalytics` bus, not new calls in components | Components already report there. The module can be deleted without touching them.                                                                                                                                      |
| `modules/google-analytics` is not changed, and its mapping is copied    | Projects edit that mapping in their forks: moving it to a shared place gives each of them a merge conflict, and a change made for Google would change the platform's data unnoticed. The two differ by now on purpose. |
| Options are passed in `app-runner.ts`, not registered by other code     | One visible place that says what is collected. A federated plugin cannot add events in this version.                                                                                                                   |
| Sign-ins, orders and payments come from the server                      | The browser cannot see a failed sign-in's reason, a sign-in on someone's behalf or a payment. Those names are refused from a browser.                                                                                  |
| `timeoutLink` passes the caller's `fetchOptions` on                     | It dropped everything but the signal, and `keepalive` has to reach `fetch`.                                                                                                                                            |

### Sessions and identity

| Decision                                                                         | Why                                                                                                                                                                 | GA4                         |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| One session for all tabs, in local storage                                       | A product opened in a new tab is the same visit, with the same campaign.                                                                                            | The same, in a cookie       |
| A sign-out, an expired sign-in, another user or organization start a new session | Several buyers share a computer, and one user buys for several organizations. Their visits are not one.                                                             | Only a pause ends a session |
| An operator on a customer's behalf has a session of their own, one per operator  | What an operator does must not count as the customer's, nor one operator's work as another's. The operator's user name is only compared in the browser, never sent. | No such notion              |
| A guest who signs in keeps the session                                           | It is the way from the first visit to the account, and the campaign belongs to it.                                                                                  | The same                    |
| Signed-out visitors get an id of the tracker's own (`ca_` and a UUID)            | The theme's guest id can be an account's id after a sign-in expired. The price: a guest's browsing does not join the guest's order.                                 | Its own client id           |
| That id is reset at a sign-in and a sign-out                                     | The next person at the computer is not the previous guest.                                                                                                          | Keeps the id                |
| Session and guest id are kept per store                                          | Two stores on one origin share the storage, and a visit is one store's.                                                                                             | The session is per property |
| A later campaign does not start a session, it sends one `campaign_details`       | The visit keeps how it began, and the second campaign is not lost.                                                                                                  | The same                    |

### Values

| Decision                                                                                      | Why                                                                                                                                             |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `price` is what a unit is sold for; `value` is price times quantity, without shipping and tax | GA4's definition.                                                                                                                               |
| Only items in the event's currency are summed                                                 | Loyalty points must not add to dollars.                                                                                                         |
| `add_to_cart` counts what the cart took                                                       | The cart can refuse a product, and its error does not always name it. So a product counts when the cart has more of it than before the request. |

### Delivery and privacy

| Decision                                                                    | Why                                                                                                                                                                 |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The queue drops the events of a visitor who is gone, retries included       | The backend compares the user and the organization, but both stay the same when an operator signs in on the user's behalf.                                          |
| `resetTracking()` is a call of its own, not a result of a closed gate       | A gate answers yes or no, so a refusal looks the same as a question not answered yet. Deleting on every closed gate would lose the visits of those who agree later. |
| Nothing is written before consent, so a reload before it loses the campaign | GA4 with its storage consent denied pays the same price.                                                                                                            |
| A `keepalive` request carries at most 32 KB                                 | A browser refuses more than 64 KB for all such requests of a page together.                                                                                         |

## Shared flows corrected at the source

The bus reported some things wrongly to every tracker. Correcting them inside the new module only would have left Google
Analytics wrong and the two in disagreement, so they are corrected where they are reported. This changes the numbers in
Google Analytics after the upgrade.

| Was                                                                                         | Is                                                                                     |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| A failed or refused addition was reported as `add_to_cart`                                  | Only what the cart took is, product by product                                         |
| The results dialog showed a refused configurable product as added                           | It goes by the same check                                                              |
| Quick clicks on a quantity stepper were reported one by one, before the cart answered       | They share one request, so they are one report, compared with the cart's answer before |
| A reorder, the choice between products with one SKU and the SKU mission reported nothing    | They report their additions                                                            |
| A product moved from the saved for later was reported with the quantity entered on the page | With the saved quantity, which is the one the cart takes                               |
| A search answered after a newer one was reported with the newer one's term and count        | Only the latest is reported                                                            |

`getAddedQuantity` and `isAddedToCart` in `shared/cart/utils` hold the rule. A caller passes the cart as it was before the
request when the product may have been in it.

## Compatibility

- Without the backend module the tracker is not loaded, so the theme can be deployed first.
- The backend module needs platform 3.1076.28 or later on the stable line, 3.1112.0 or later on the edge line.
- No change of styles, locale keys, routes, the `@vc-frontend/core` facade or dependencies.
- What a fork has to merge by hand is listed in the pull request, under "Breaking changes".

## Verification

- **Unit and scenario tests** next to the code. `visits.test.ts` runs whole visits through the module's real `init`:
  tabs, sign-ins, campaigns, a withdrawn consent, two stores, two operators.
- **In a browser**, the production build against a local platform 3.1116.0 on SQL Server: sessions across tabs, campaigns,
  sign-in and sign-out, a sign-in on behalf, a pause, cart changes, a reorder and a list with a refused product, a bulk
  order, the saved for later.
- **Only by tests:** products paid in points, a reorder from the list of orders and from the purchased products, the bulk
  order dialog, the SKU mission, quick clicks on a stepper, two operators, two stores, `resetTracking()`.

## Limits

- A request that leaves after another tab changed the token, and before this page knows, can record a customer's event as
  the operator's, or the other way round. Only the server can close this gap; it would take one more optional field on the event.
- A tab that still shows a visitor who is gone records nothing until it learns who is there.
- `begin_checkout` fires at every opening of the cart page when the checkout is on it, which is the theme's default. It is
  no sign of intent by itself.
- Lists of saved, for-later and recently viewed products do not ask for the currency of a price, so a product added from one
  of them counts as in the page's currency.
- `resetTracking()` cannot call back a request already on its way, nor empty the queue of another tab: that one relies on
  its own gate.

## Later: cart changes from the server

Most of the work in `add_to_cart` comes from one thing: the storefront works out from the cart's answer what was really
added. The server knows it. This is an improvement for later, and cheapest before the backend module's first release: until
then the event names can move from the browser to the server without a transition. Read from the code of the platform
and its modules, not tried yet:

- The cart module publishes `CartChangedEvent` after a save, with the cart before and after. The backend module records
  orders from such an event already.
- The browser still has to say what only it knows: the session, the guest id and the page, as a header on cart requests. No
  header would mean nothing recorded, which keeps consent working and leaves out imports and API calls.
- Not a visitor's action, though the cart changes: the bought lines removed after an order, a guest's cart merged at sign-in,
  gifts. Wishlists and the saved for later are carts too.
- `updateCartQuantity` does not load prices, so a new line may have none at the moment of the save.
- Google Analytics goes on taking its events from the browser, so the checks in the shared flows stay for it and for the
  results dialogs.
