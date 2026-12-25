// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  and,
  authenticated,
  definePluginManifest,
  not,
  or,
  pluginContributions,
  settingEnabled,
  settingValue,
  themeSetting,
  userCan,
} from "../manifest.mjs";
import type { IPluginContributionsType } from "@vc-frontend/core";

describe("condition builders", () => {
  it("serialise to the plain AST", () => {
    expect(settingEnabled("VirtoCommerce.SalesRep", "SalesRep.Enabled")).toEqual({
      setting: "SalesRep.Enabled",
      module: "VirtoCommerce.SalesRep",
    });
    expect(authenticated()).toEqual({ authenticated: true });
    expect(userCan("a")).toEqual({ can: "a" });
    expect(userCan("a", "b")).toEqual({ and: [{ can: "a" }, { can: "b" }] });
    expect(or(not(authenticated()), themeSetting("x"))).toEqual({
      or: [{ not: { authenticated: true } }, { themeSetting: "x" }],
    });
  });

  it("keep `eq` off the JSON until it is called", () => {
    const mode = settingValue("M", "Mode");

    expect(JSON.parse(JSON.stringify(mode))).toEqual({ setting: "Mode", module: "M" });
    expect(mode.eq("on")).toEqual({ setting: "Mode", module: "M", eq: "on" });
    expect(JSON.parse(JSON.stringify(themeSetting("t").eq(3)))).toEqual({ themeSetting: "t", eq: 3 });
  });

  it("reject what cannot be serialised or evaluated", () => {
    expect(() => userCan()).toThrow(/at least one permission/);
    expect(() => and()).toThrow(/at least one condition/);
    expect(() => settingEnabled("M", "")).toThrow(/non-empty string/);
    expect(() => settingEnabled("", "x")).toThrow(/the module id must be a non-empty string/);
    expect(() => settingValue("M", "x").eq({})).toThrow(/string, number, boolean or null/);
  });
});

describe("definePluginManifest", () => {
  it("emits the whole sales-rep declaration", () => {
    const access = userCan("sales-rep:access");

    const contributions = definePluginManifest({
      when: settingEnabled("VirtoCommerce.SalesRep", "SalesRep.Enabled"),
      routes: [
        { path: "sales-reps", parent: "Company", name: "SalesReps" },
        { path: "documents", parent: "Company", name: "SalesRepDocuments", when: userCan("a", "b") },
      ],
      menu: [
        {
          surface: "header",
          group: "corporate",
          id: "sales-reps",
          title: "t",
          icon: "user-group",
          routeName: "SalesReps",
          priority: 40,
        },
        {
          surface: "account",
          id: "hub",
          title: "h",
          priority: 5,
          when: access,
          children: [{ id: "docs", title: "d", routeName: "SalesRepDocuments", when: userCan("a", "b") }],
        },
      ],
      slots: [
        { at: "accountMenu/my-customers", policy: "reserve" },
        { at: "mobileMenu/my-customers", policy: "none" },
        { at: "sharedList/provenance-note", policy: "reserve", when: (field) => field("scope").eq("Customer") },
      ],
    });

    expect(contributions).toEqual({
      format: 1,
      when: { setting: "SalesRep.Enabled", module: "VirtoCommerce.SalesRep" },
      routes: [
        { path: "sales-reps", name: "SalesReps", parent: "Company" },
        {
          path: "documents",
          name: "SalesRepDocuments",
          parent: "Company",
          when: { and: [{ can: "a" }, { can: "b" }] },
        },
      ],
      menu: [
        {
          surface: "header",
          group: "corporate",
          id: "sales-reps",
          title: "t",
          routeName: "SalesReps",
          icon: "user-group",
          priority: 40,
        },
        {
          surface: "account",
          id: "hub",
          title: "h",
          priority: 5,
          when: { can: "sales-rep:access" },
          children: [
            { id: "docs", title: "d", routeName: "SalesRepDocuments", when: { and: [{ can: "a" }, { can: "b" }] } },
          ],
        },
      ],
      slots: [
        { at: "accountMenu/my-customers", policy: "reserve" },
        { at: "mobileMenu/my-customers", policy: "none" },
        { at: "sharedList/provenance-note", policy: "reserve", when: { field: "scope", eq: "Customer" } },
      ],
    });
  });

  it("is JSON-stable: nothing in the result is a function or survives only by reference", () => {
    const contributions = definePluginManifest({
      when: settingValue("M", "Mode"),
      slots: [{ at: "productCard/card-button", policy: "reserve", when: (field) => not(field("hasVariations")) }],
    });

    expect(JSON.parse(JSON.stringify(contributions))).toEqual(contributions);
  });

  it("emits `blocksBoot` only when it is true, and refuses anything but a boolean", () => {
    expect(definePluginManifest({ blocksBoot: true })).toEqual({ format: 1, blocksBoot: true });
    expect(definePluginManifest({ blocksBoot: false })).toEqual({ format: 1 });
    expect(() => definePluginManifest({ blocksBoot: "yes" } as never)).toThrow(/`blocksBoot` must be a boolean/);
  });

  it("emits Site Builder sections with their kind, a section when left out", () => {
    const schema = { name: { "en-US": "Promo", de: "Aktion" }, icon: "megaphone", settings: [{ id: "title", type: "string" }] };

    expect(
      definePluginManifest({
        siteBuilderSections: [
          { type: "sample-promo", schema },
          { type: "sample-promo-item", kind: "block", schema: { name: "Item", settings: [] } },
        ],
      }),
    ).toEqual({
      format: 1,
      siteBuilderSections: [
        { type: "sample-promo", kind: "section", schema },
        { type: "sample-promo-item", kind: "block", schema: { name: "Item", settings: [] } },
      ],
    });
  });

  it("refuses a section the designer could not show", () => {
    const ok = { name: "P", settings: [] };

    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "", schema: ok }] })).toThrow(/siteBuilderSections\[0\]: `type`/);
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "custom-promo", schema: ok }] })).toThrow(
      /must not start with "custom-"/,
    );
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "p-a", kind: "widget", schema: ok } as never] })).toThrow(
      /`kind` must be "section" or "block"/,
    );
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "p-a" } as never] })).toThrow(/`schema` must be an object/);
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { name: " ", settings: [] } }] })).toThrow(
      /`schema.name`/,
    );
    expect(() =>
      definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { name: { en: "P" }, settings: [] } }] }),
    ).toThrow(/keyed by culture names, such as "en-US"/);
    expect(() =>
      definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { name: { "en-US": "P", title: "X" }, settings: [] } }] }),
    ).toThrow(/keyed by culture names/);
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { name: "P" } } as never] })).toThrow(
      /`schema.settings` must be a list/,
    );
    expect(() =>
      definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { name: "P", settings: [{ id: "x" }] } } as never] }),
    ).toThrow(/`schema.settings\[0\].type` must be a non-empty string/);
    expect(() =>
      definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { ...ok, targetTemplates: "product" } } as never] }),
    ).toThrow(/`schema.targetTemplates` must be a list/);
    expect(() =>
      definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { ...ok, blocks: "p-a-item" } } as never] }),
    ).toThrow(/`schema.blocks` must be a list/);
    expect(() =>
      definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { ...ok, includeShared: "title" } } as never] }),
    ).toThrow(/`schema.includeShared` must be a list/);
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { ...ok, limit: 0 } }] })).toThrow(
      /`schema.limit` must be a whole number above 0/,
    );
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { ...ok, limit: 1.5 } }] })).toThrow(
      /`schema.limit` must be a whole number above 0/,
    );
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: `p-${"a".repeat(255)}`, schema: ok }] })).toThrow(
      /`type` must be at most 256 characters/,
    );
    expect(() =>
      definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { name: "x".repeat(257), settings: [] } }] }),
    ).toThrow(/`schema.name` must be at most 256 characters/);
    expect(() =>
      definePluginManifest({
        siteBuilderSections: [
          { type: "p-a", schema: { ...ok, settings: [{ type: "select", options: [{ value: "a", label: { "en-US": "x".repeat(257) } }] }] } },
        ],
      }),
    ).toThrow(/`schema.settings\[0\].options\[0\].label` must be at most 256 characters/);
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { ...ok, custom: true } } as never] })).toThrow(
      /`schema.custom` marks the theme's own section types/,
    );
    expect(() => definePluginManifest({ siteBuilderSections: [{ type: "p-a", schema: { ...ok, static: "top" } } as never] })).toThrow(
      /`schema.groups` and `schema.static`/,
    );
    expect(() =>
      definePluginManifest({
        siteBuilderSections: [
          { type: "p-a", schema: ok },
          { type: "p-a", kind: "block", schema: ok },
        ],
      }),
    ).toThrow(/type "p-a" is declared twice/);
  });

  it("emits only the format for an empty declaration", () => {
    expect(definePluginManifest({})).toEqual({ format: 1 });
  });

  it("refuses a field term anywhere but a slot", () => {
    expect(() => definePluginManifest({ when: { field: "x" } })).toThrow(/only valid on a slot/);
    expect(() =>
      definePluginManifest({ routes: [{ path: "/p", name: "P", when: and(authenticated(), { field: "x" }) }] }),
    ).toThrow(/only valid on a slot/);
  });

  it("lets one link id sit in several places, as the host's own menu does, but not twice in one", () => {
    const link = { surface: "header", id: "docs", title: "t", routeName: "Docs" } as const;

    expect(() =>
      definePluginManifest({
        menu: [
          { ...link, group: "corporate" },
          { ...link, group: "main" },
        ],
      }),
    ).not.toThrow();
    expect(() =>
      definePluginManifest({ menu: [{ ...link, group: "main" }, { ...link, group: "main" }] }),
    ).toThrow(/menu: id "docs" is declared twice in group "main"/);
  });

  it("refuses a malformed declaration with the place it is in", () => {
    expect(() => definePluginManifest({ routes: [{ path: "/a", name: "A" }, { path: "/b", name: "A" }] })).toThrow(
      /routes: name "A" is declared twice/,
    );
    expect(() => definePluginManifest({ routes: [{ path: "page", name: "P" }] })).toThrow(
      /routes\[0\]: a route without `parent` needs an absolute `path`/,
    );
    expect(() => definePluginManifest({ slots: [{ at: "productCard", policy: "reserve" }] })).toThrow(
      /slots\[0\]: `at` must read "<category>\/<name>"/,
    );
    expect(() => definePluginManifest({ slots: [{ at: "a/b", policy: "hold" }] })).toThrow(/slots\[0\]: `policy`/);
    expect(() => definePluginManifest({ menu: [{ surface: "footer" }] })).toThrow(/menu\[0\]: `surface`/);
    expect(() => definePluginManifest({ menu: [{ surface: "account", id: "a", title: "t" }] })).toThrow(
      /menu\[0\]: an account section needs `children`/,
    );
    expect(() => definePluginManifest({ when: { setting: "a", module: "M", can: "b" } })).toThrow(/unknown condition/);
    expect(() => definePluginManifest({ when: { setting: "a" } })).toThrow(/`module` must be a non-empty string/);
    expect(() => definePluginManifest({ when: { can: "b", module: "M" } })).toThrow(
      /`module` is only valid on a `setting`/,
    );
    expect(() => definePluginManifest({ when: { can: "b", eq: 1 } })).toThrow(/`eq` is not valid on a `can`/);
    expect(() => definePluginManifest({ when: { and: [] } })).toThrow(/non-empty list/);
  });
});

describe("pluginContributions", () => {
  let dir: string | undefined;

  afterEach(() => {
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
      dir = undefined;
    }
  });

  function withPluginJson(pluginJson: unknown, contributions: IPluginContributionsType = { format: 1, when: { setting: "X", module: "M" } }) {
    dir = mkdtempSync(join(tmpdir(), "vc-contributions-"));
    writeFileSync(join(dir, "plugin.json"), JSON.stringify(pluginJson));
    const plugin = pluginContributions(contributions);
    plugin.configResolved({ publicDir: dir, root: dir, build: { outDir: "dist" } });
    const context = { error: vi.fn((message: string) => { throw new Error(message); }) };
    return { plugin, context };
  }

  it("accepts a project whose public/plugin.json exists", () => {
    const { plugin, context } = withPluginJson({ id: "p" });

    expect(() => plugin.buildStart.call(context)).not.toThrow();
  });

  it("writes the declaration into the built plugin.json, next to what the plugin declared there", () => {
    const { plugin } = withPluginJson({ id: "p", contentFiles: ["styles.css"] });
    // What Vite leaves in outDir after copying public/.
    mkdirSync(join(dir!, "dist"));
    writeFileSync(join(dir!, "dist", "plugin.json"), JSON.stringify({ id: "p", contentFiles: ["styles.css"] }));

    plugin.closeBundle.call({ error: vi.fn() });

    expect(JSON.parse(readFileSync(join(dir!, "dist", "plugin.json"), "utf8"))).toEqual({
      id: "p",
      contentFiles: ["styles.css"],
      contributions: { format: 1, when: { setting: "X", module: "M" } },
    });
  });

  it("fails the build when public/plugin.json did not reach the output", () => {
    const { plugin, context } = withPluginJson({ id: "p" });

    expect(() => plugin.closeBundle.call(context)).toThrow(/dist[\\/]plugin.json is missing/);
  });

  it("fails the build when there is no plugin.json at all", () => {
    const plugin = pluginContributions({ format: 1 });
    plugin.configResolved({ publicDir: join(tmpdir(), "vc-contributions-missing"), root: tmpdir(), build: { outDir: "dist" } });
    const context = { error: vi.fn((message: string) => { throw new Error(message); }) };

    expect(() => plugin.buildStart.call(context)).toThrow(/public\/plugin.json, which is missing/);
  });

  describe("Site Builder section types", () => {
    function buildStartWith(pluginJson: unknown, types: string[]) {
      const { plugin, context } = withPluginJson(
        pluginJson,
        definePluginManifest({ siteBuilderSections: types.map((type) => ({ type, schema: { name: "P", settings: [] } })) }),
      );
      return () => plugin.buildStart.call(context);
    }

    it("accepts types named after the remote in plugin.json", () => {
      expect(buildStartWith({ id: "Module.Id", remote: { name: "sample" } }, ["sample-promo", "sample-promo-2"])).not.toThrow();
    });

    it("names a type after the plugin id when plugin.json names no remote", () => {
      expect(buildStartWith({ id: "sample" }, ["sample-promo"])).not.toThrow();
      expect(buildStartWith({ id: "sample" }, ["other-promo"])).toThrow(/must read "sample-<.*, after `id` in plugin.json/);
    });

    it.each(["promo", "other-promo", "sample-", "sample-Promo", "sample-promo_2", "sample--promo"])(
      "fails the build on the type %s",
      (type) => {
        expect(buildStartWith({ id: "x", remote: { name: "sample" } }, [type])).toThrow(/must read "sample-</);
      },
    );
  });
});
