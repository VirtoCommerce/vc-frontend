# Declarations reference (`plugin.config.ts`)

**For:** plugin authors writing `plugin.config.ts`. Why declarations exist and what they buy:
[the guide, section 4](./README.md#4-declare-then-implement).

> **TL;DR**
>
> - `plugin.config.ts` tells the storefront what a plugin adds **before its code loads**.
> - The build writes it into `plugin.json` as `contributions`; the platform serves it with the plugin list.
> - It **announces**, it does not register: `init()` still adds every route and component itself. Menu entries and
>   Site Builder section types are the exception: a declared one stays once the plugin loads, so `init()` adds a menu
>   entry only to change it, and registers a section type's component, not its schema.

## 1. Example

```ts
// plugin.config.ts
import { definePluginManifest, settingEnabled, userCan } from "@vc-frontend/core/manifest";

export default definePluginManifest({
  when: settingEnabled("VirtoCommerce.SalesRep", "SalesRep.Enabled"),
  routes: [{ path: "documents", parent: "Company", name: "SalesRepDocuments", when: userCan("sales-rep-documents:read") }],
  menu: [
    {
      surface: "header",
      group: "corporate",
      id: "sales-rep-documents",
      title: "sales_rep.navigation.documents",
      routeName: "SalesRepDocuments",
    },
  ],
  slots: [{ at: "sharedList/provenance-note", policy: "reserve", when: (field) => field("scope").eq("Customer") }],
});
```

The build turns it into plain JSON:

```json
{
  "format": 1,
  "when": { "setting": "SalesRep.Enabled", "module": "VirtoCommerce.SalesRep" },
  "routes": [{ "path": "documents", "name": "SalesRepDocuments", "parent": "Company", "when": { "can": "sales-rep-documents:read" } }],
  "menu": [{ "surface": "header", "group": "corporate", "id": "sales-rep-documents", "title": "sales_rep.navigation.documents", "routeName": "SalesRepDocuments" }],
  "slots": [{ "at": "sharedList/provenance-note", "policy": "reserve", "when": { "field": "scope", "eq": "Customer" } }]
}
```

Every field is optional. `definePluginManifest({})` declares nothing.

## 2. Entries

| Entry                   | What the storefront does with it                                     | Notes                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `when`                  | false ⇒ the plugin is skipped: nothing of it is fetched              | Global conditions only                                                                                                     |
| `blocksBoot`            | the first render waits for this plugin's `init()`                    | Off by default. Every page pays the wait                                                                                   |
| `routes[]`              | a placeholder route under `parent`, until `init()` adds the real one | `parent` is a host route name; none = a root route, and its `path` starts with `/`                                         |
| `menu[]`                | a menu entry, shown before the code loads                            | `surface: "header"` takes a `group` (`main`, `purchasing`, `marketing`, `user`, `corporate`); `"account"` takes `children` |
| `slots[]`               | holds the place in a host page while the plugin loads                | `at` is `"<category>/<name>"`; `policy` below                                                                              |
| `siteBuilderSections[]` | offers a section or block type in the Site Builder designer          | `type` is `"<remote name>-<name>"`; [section 3](#3-site-builder-sections)                                                  |

**Slot policies:**

| `policy`  | While the plugin loads                                    | Use for                                           |
| --------- | --------------------------------------------------------- | ------------------------------------------------- |
| `reserve` | holds the slot's box; reveals your component once settled | a component that must not make the page jump      |
| `block`   | holds a whole region, with a loader                       | a region that must not show without you (payment) |
| `none`    | holds nothing                                             | data you contribute to host markup                |

A `reserve` slot with no host markup of its own to keep is sized by the host: `productCard/card-button` holds a
button's height, `productActions/<name>` one icon button.

On a phone the catalog list shows the `productActions` of a product as rows of its ⋮ menu. Build the action from
`VcProductActionsButton`, which is a menu row there with its label as the text, and change the label with the state: a
row does not show `active` and has no `aria-pressed`.

Each action mounts a second time when that menu first opens, and both copies stay mounted after it closes. Keep the
action's state outside the component, by product id, and do not fetch or send analytics in `onMounted`.

```vue
<!-- label: isInList ? t("compare.remove") : t("compare.add") -->
<VcProductActionsButton icon="compare" :active="isInList" :tooltip-text="label" @click="toggle" />
```

A plain `<button>` still shows in the menu, but the keyboard cannot reach it. A host that runs a dev build warns about it
in the console; a production host does not.

Not declarable, because nothing about them shows before the code runs: locales, Apollo cache policies, wishlist
sharing scopes, product configuration sources, anything the plugin keeps to itself.

## 3. Site Builder sections

A plugin adds a section type to Site Builder in two parts: the schema in `plugin.config.ts`, which the designer reads,
and the component, which `init()` registers.

```ts
// plugin.config.ts
import { definePluginManifest } from "@vc-frontend/core/manifest";

export default definePluginManifest({
  siteBuilderSections: [
    {
      type: "sample-plugin-promo",
      schema: {
        name: "Promo banner",
        icon: "lucide-megaphone",
        blocks: ["sample-plugin-promo-item"],
        excludeShared: ["background"],
        settings: [
          { id: "title", type: "string", label: "Title", default: "Hello" },
          { id: "text", type: "text", label: "Text" },
        ],
      },
    },
    {
      type: "sample-plugin-promo-item",
      kind: "block",
      schema: { name: "Promo item", settings: [{ id: "label", type: "string", label: "Label" }] },
    },
  ],
});
```

```ts
// src/index.ts
import { EXTENSION_CATEGORIES, useExtensionRegistry } from "@vc-frontend/core";
import { defineAsyncComponent } from "vue";

export function init(): void {
  useExtensionRegistry().register(EXTENSION_CATEGORIES.pageBuilderSection, "sample-plugin-promo", {
    component: defineAsyncComponent(() => import("./sections/promo-section.vue")),
  });
}
```

The build writes the entries into `plugin.json` with `kind` filled in:

```json
"siteBuilderSections": [
  { "type": "sample-plugin-promo", "kind": "section", "schema": { "name": "Promo banner", "icon": "lucide-megaphone", "blocks": ["sample-plugin-promo-item"], "excludeShared": ["background"], "settings": [ … ] } },
  { "type": "sample-plugin-promo-item", "kind": "block", "schema": { "name": "Promo item", "settings": [ … ] } }
]
```

| Field                                                             | Meaning                                                                                                                                     |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                                                            | `<remote name>-<lowercase words joined by ->`. Pages store it, so renaming it orphans placed sections                                       |
| `kind`                                                            | `section` (default): in "Add section". `block`: only inside a section whose `schema.blocks` lists it                                        |
| `schema.name`                                                     | the name in the designer: a text, or `{ "en-US": …, "de-DE": … }`                                                                           |
| `schema.settings`                                                 | the fields the designer edits, written like the host's own schemas (`id`, `type`, `label`, `default`, …)                                    |
| `schema.targetTemplates`                                          | the templates the section may go on; when left out, any template that does not list its own section types                                   |
| `schema.limit`                                                    | how many times one page may hold it                                                                                                         |
| `schema.blocks`                                                   | the block types the section takes; the section's component renders them                                                                     |
| `schema.excludeShared`                                            | `true` for none of the shared settings (a section's `anchor` and `background`, a block's `name` and `anchor`), or the ids of those left out |
| `schema.icon`, `info`, `displayField`, `includeShared`, `default` | as in the host's schemas (`client-app/plugins/builder-preview/schemas/`)                                                                    |

What the storefront does with them:

1. **In the designer**, the preview adds the types of every plugin whose `when` holds to the catalog it sends to Site
   Builder, so they show in "Add section" with the host's own. A template that lists its section types (the product
   page) takes a plugin section only when the section's `targetTemplates` names that template.
2. **On a page**, the section renders the component `init()` registered under the same `type`; a type nothing
   registers renders nothing. The component gets the section's settings as props, like a host section, the shared
   `background` too: apply it, or leave it out with `excludeShared: ["background"]`.
3. **A plugin that is off or missing** declares nothing, so its types leave the catalog and its sections on pages
   render nothing. When a plugin fails, its types leave the catalog too, but a section component its code registered
   stays registered, so its placed sections still render, also when a timed-out `init()` registers the component
   only after the failure. The page keeps them: they come back when the plugin does.

Rules:

1. **The type starts with the plugin's remote name and a `-`.** `yarn build` refuses any other name, and the
   storefront skips it at runtime, entry by entry. A type starting with `custom-` is refused: it belongs to the theme's
   own section types.
2. **A host type of the same name wins in the catalog**, which keeps the host's schema. Do not register a host type in
   `init()`.
3. **The settings are not checked against a list.** Use the field types of the host's own schemas. `yarn build` and
   the storefront check the same shape: `settings`, `targetTemplates`, `blocks` and `includeShared` are lists, `limit` a
   whole number above 0, the type, the name and every `label` at most 256 characters, as the server takes them, and no
   `schema.custom`, `groups` or `static`, which the theme's own and the host's own sections use.
4. **In the designer, the plugin's `when` and `permission` are evaluated for the preview frame's own session when it
   starts**, not for the user previewed: a plugin gated on the visitor offers its types only when that session passes.
   Gate on settings to always offer them.

## 4. Conditions

| Builder                           | True when                                           | Where                    |
| --------------------------------- | --------------------------------------------------- | ------------------------ |
| `settingEnabled(module, key)`     | the store module's setting `key` is `true`          | anywhere                 |
| `settingValue(module, key).eq(v)` | that setting equals `v`                             | anywhere                 |
| `themeSetting(key)` / `.eq(v)`    | the `settings_data.json` key is `true` / equals `v` | anywhere                 |
| `authenticated()`                 | the user is signed in                               | anywhere                 |
| `userCan(p, …)`                   | the user holds every permission listed              | anywhere                 |
| `field(path)` / `.eq(v)`          | `path` in the slot's data is truthy / equals `v`    | **slots only**           |
| `and(…)`, `or(…)`, `not(c)`       | as named                                            | wherever their parts are |

1. **Global conditions are read once, at startup**, after the user is known. Signing in or out reloads the page, so
   they follow; a role or setting changed while the tab stays open applies on the next page load.
2. **Slot conditions are read on every render, per item**: true for one product card, false for the next. So they
   never stop a download. They only hold the place while the plugin loads; after that, the `condition` the
   component was registered with decides where it shows. Give both the same rule.
3. **`field` is the argument of a slot's `when` callback**, typed against that slot's data. A path that does not
   exist, or `field` outside a slot, does not compile.
4. **These are loading rules, not security.** Settings are public and so is the plugin's code; the backend
   authorizes every query.

**What `field` sees, per slot:**

| Slots                                                                                  | Data                            |
| -------------------------------------------------------------------------------------- | ------------------------------- |
| `productCard/*`, `productPage/*`, `productActions/*`                                   | the `Product`                   |
| `paymentPage/*`, `orderPaymentPage/*`                                                  | `{ order, paymentTypeName }`    |
| `cartPayment/*`                                                                        | `{ paymentTypeName }`           |
| `orderDetails/*`                                                                       | the `CustomerOrderType`         |
| `sharedList/*`                                                                         | the list's `SharingSettingType` |
| `headerMenu/*`, `mobileMenu/*`, `accountMenu/*`, `mobileHeader/*`, `topHeaderStatus/*` | nothing: global conditions only |

Paths go four levels deep and do not enter arrays. The exact types: `SlotContextMapType` in the contract.

## 5. Rules

1. **Add a declared route in `init()` before the first `await`.** Only then can the storefront tell the call is
   yours; a later one is refused.
2. **Write host names as text** (`parent: "Company"`, `at: "sharedList/provenance-note"`). `plugin.config.ts` runs
   in node during your build, where `@vc-frontend/core` has no runtime: importing `ROUTES` from it fails the build.
   The names are still type-checked against the host's, so a host rename fails your `type-check`.
3. **Give menu ids a plugin-specific name.** An id the menu already has is refused.
4. **A declared title is a locale key**, shown with `t(key)` before your locales load. Until they do, it shows
   the raw key.
5. **A permission check in a route's `beforeEnter` belongs in its `when` too**, so no placeholder exists for a user
   who cannot pass it.

## 6. When a declaration is wrong

1. **Your build catches most of it.** `yarn type-check`: an unknown parent route, slot, menu group or field path.
   `yarn build`: a name declared twice, a root route whose `path` lacks a leading `/`, a Site Builder section type not
   named after the remote or a section schema of the wrong shape.
2. **What still reaches the storefront broken costs that plugin alone.** It is skipped, everything it declared is
   withdrawn, and the reason is in `usePluginsStatus()`.

```ts
import { usePluginsStatus } from "@vc-frontend/core";

const { plugins } = usePluginsStatus();
// [{ name: "sales-rep", state: "skipped", reason: "its declared `when` is false (…)" }]
```

3. **An entry this storefront cannot place costs that entry alone**: a route whose `parent` does not exist here or
   whose name is taken, a menu link to a route that does not exist, a slot another plugin holds, a Site Builder
   section type not named after the plugin's remote or declared by another plugin. The console warns
   `[MF] "<plugin>" declares … - skipped`, and the plugin still loads, so `usePluginsStatus()` shows it `loaded`
   ([S7](./scenarios/s7-missing-or-broken.md)).

## 7. Locally

A plugin loaded through `APP_MODULES_FEDERATION_REMOTES` is read the same way, from the `plugin.json` beside its
`mf-manifest.json`. `yarn build` writes that file; `yarn dev` does not, so with `yarn dev` the storefront sees no
declarations.
