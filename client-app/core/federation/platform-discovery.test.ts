import { generateSnapshotFromManifest, getResourceUrl } from "@module-federation/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initFederatedModules } from "./index";
import type { IPlatformPlugin } from "./index";
import type { Manifest } from "@module-federation/sdk";

const { loadRemoteMock, registerRemotesMock, registerPluginsMock, loggerErrorMock, loggerWarnMock, loggerInfoMock } =
  vi.hoisted(() => ({
    loadRemoteMock: vi.fn(),
    registerRemotesMock: vi.fn(),
    registerPluginsMock: vi.fn(),
    loggerErrorMock: vi.fn(),
    loggerWarnMock: vi.fn(),
    loggerInfoMock: vi.fn(),
  }));

vi.mock("@module-federation/enhanced/runtime", () => ({
  loadRemote: loadRemoteMock,
  registerRemotes: registerRemotesMock,
  registerPlugins: registerPluginsMock,
}));

vi.mock("@/core/utilities", () => ({
  Logger: { error: loggerErrorMock, warn: loggerWarnMock, info: loggerInfoMock, debug: vi.fn() },
}));

vi.mock("@/core-api/package.json", () => ({ version: "1.4.0" }));

const COMPATIBLE_MANIFEST = { metaData: { requiredHostVersion: "^1.0.0" } };

function stubManifestFetch(
  manifest: unknown = COMPATIBLE_MANIFEST,
  init?: { servedFrom?: string },
): ReturnType<typeof vi.fn> {
  // `url` is the post-redirect URL a real Response carries; without it the loader's response-origin
  // check silently never runs in any test.
  const fetchMock = vi.fn().mockImplementation((requested: string) =>
    Promise.resolve({
      ok: true,
      status: 200,
      url: init?.servedFrom ?? requested,
      json: () => Promise.resolve(manifest),
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Shaped like the xAPI projection: entry.path is same-origin and carries the `$(ModuleId)` token. */
function platformPlugin(overrides: Partial<IPlatformPlugin> = {}): IPlatformPlugin {
  return {
    id: "VirtoCommerce.SalesRep",
    version: "3.1000.0",
    entry: {
      type: "script",
      path: "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/remoteEntry.js",
      hash: "8DBA4F3C",
    },
    contentFiles: [],
    remote: { name: "sales-rep", exposed: "./plugin" },
    ...overrides,
  };
}

describe("platform-served plugin discovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadRemoteMock.mockResolvedValue({ init: vi.fn() });
    document.head.querySelectorAll("link[data-mf-plugin-style]").forEach((node) => node.remove());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("registers the manifest that sits next to the platform's entry, cache-busted by its hash", async () => {
    const fetchMock = stubManifestFetch();

    const result = await initFederatedModules({ plugins: [platformPlugin()] });

    const expected = `${globalThis.location.origin}/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/mf-manifest.json?v=8DBA4F3C`;
    expect(fetchMock).toHaveBeenCalledWith(expected, expect.anything());
    expect(registerRemotesMock).toHaveBeenCalledWith([{ name: "sales-rep", entry: expected }]);
    expect(result.loaded).toEqual(["sales-rep"]);
  });

  it("does not carry the entry's own query over to the manifest beside it", async () => {
    const fetchMock = stubManifestFetch();
    const path = "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/remoteEntry.js?build=7";

    await initFederatedModules({ plugins: [platformPlugin({ entry: { type: "script", path, hash: "8DBA4F3C" } })] });

    const expected = `${globalThis.location.origin}/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/mf-manifest.json?v=8DBA4F3C`;
    expect(fetchMock).toHaveBeenCalledWith(expected, expect.anything());
  });

  /** The URL the MF runtime imports: snapshot from the manifest, our hook, then publicPath + remoteEntry. */
  async function remoteEntryUrlFor(plugin: IPlatformPlugin, remoteEntryName = "remoteEntry.js"): Promise<string> {
    vi.resetModules();
    const { initFederatedModules: freshInit } = await import("./index");
    const manifest = {
      id: "sales-rep",
      name: "sales-rep",
      metaData: {
        requiredHostVersion: "^1.0.0",
        name: "sales-rep",
        type: "app",
        buildInfo: { buildVersion: "1.0.0", buildName: "sales-rep" },
        remoteEntry: { name: remoteEntryName, path: "", type: "module" },
        types: { path: "", name: "" },
        globalName: "sales-rep",
        pluginVersion: "1.23.3",
        publicPath: "auto",
      },
      shared: [],
      remotes: [],
      exposes: [],
    };
    stubManifestFetch(manifest);

    await freshInit({ plugins: [plugin] });

    const [[[{ entry: manifestUrl }]]] = registerRemotesMock.mock.calls as [[[{ entry: string }]]];
    const [[runtimePlugins]] = registerPluginsMock.mock.calls as [[{ name: string; loadRemoteSnapshot?: HookType }[]]];
    const hook = runtimePlugins.find(({ name }) => name === "vc-versioned-remote-entry")?.loadRemoteSnapshot;
    const remoteSnapshot = generateSnapshotFromManifest(manifest as unknown as Manifest, { version: manifestUrl });
    const { remoteSnapshot: versioned } = hook!({ remoteSnapshot, manifestUrl, from: "manifest" });
    return getResourceUrl(versioned as { publicPath: string }, (versioned as { remoteEntry: string }).remoteEntry);
  }

  type HookType = (args: { remoteSnapshot: object; manifestUrl?: string; from: string }) => { remoteSnapshot: object };

  const PLUGIN_FOLDER = "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend";

  it("imports remoteEntry.js versioned with the entry's hash, not only the manifest", async () => {
    expect(await remoteEntryUrlFor(platformPlugin())).toBe(
      `${globalThis.location.origin}${PLUGIN_FOLDER}/remoteEntry.js?v=8DBA4F3C`,
    );
  });

  it("imports remoteEntry.js unversioned when the platform declares no hash", async () => {
    const plugin = platformPlugin({ entry: { type: "script", path: `${PLUGIN_FOLDER}/remoteEntry.js` } });

    expect(await remoteEntryUrlFor(plugin)).toBe(`${globalThis.location.origin}${PLUGIN_FOLDER}/remoteEntry.js`);
  });

  it("replaces a version the manifest already gives remoteEntry, keeping its other parameters and fragment", async () => {
    expect(await remoteEntryUrlFor(platformPlugin(), "remoteEntry.js?v=old&x=1#f")).toBe(
      `${globalThis.location.origin}${PLUGIN_FOLDER}/remoteEntry.js?v=8DBA4F3C&x=1#f`,
    );
  });

  it("loads the expose key the plugin declares", async () => {
    stubManifestFetch();

    await initFederatedModules({ plugins: [platformPlugin()] });

    expect(loadRemoteMock).toHaveBeenCalledWith("sales-rep/plugin");
  });

  it("falls back to the platform's default expose key", async () => {
    stubManifestFetch();

    await initFederatedModules({ plugins: [platformPlugin({ remote: { name: "sales-rep" } })] });

    expect(loadRemoteMock).toHaveBeenCalledWith("sales-rep/Module");
  });

  it("names the remote after the module id when the platform declares no remote name", async () => {
    stubManifestFetch();

    const result = await initFederatedModules({ plugins: [platformPlugin({ remote: null })] });

    expect(result.loaded).toEqual(["VirtoCommerce.SalesRep"]);
  });

  it("skips a plugin whose permission the user lacks, without fetching anything", async () => {
    const fetchMock = stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [platformPlugin({ permission: "sales-rep:access" })],
      hasPermission: () => false,
    });

    expect(result).toEqual({ loaded: [], failed: [], skipped: ["sales-rep"] });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(loadRemoteMock).not.toHaveBeenCalled();
  });

  it("loads a permission-gated plugin when the user holds the permission", async () => {
    stubManifestFetch();
    const hasPermission = vi.fn().mockReturnValue(true);

    const result = await initFederatedModules({
      plugins: [platformPlugin({ permission: "sales-rep:access" })],
      hasPermission,
    });

    expect(hasPermission).toHaveBeenCalledWith("sales-rep:access");
    expect(result.loaded).toEqual(["sales-rep"]);
  });

  it("skips a permission-gated plugin when the host provides no permission check", async () => {
    stubManifestFetch();

    const result = await initFederatedModules({ plugins: [platformPlugin({ permission: "sales-rep:access" })] });

    expect(result.skipped).toEqual(["sales-rep"]);
  });

  it("skips a plugin the platform advertises without an entry path", async () => {
    stubManifestFetch();

    const result = await initFederatedModules({ plugins: [platformPlugin({ entry: null })] });

    expect(result.skipped).toEqual(["sales-rep"]);
    expect(registerRemotesMock).not.toHaveBeenCalled();
  });

  it("injects stylesheets the plugin ships separately, once each", async () => {
    stubManifestFetch();
    const plugin = platformPlugin({
      contentFiles: [
        { type: "style", path: "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/style.css", hash: "AA11" },
        { type: "script", path: "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/extra.js", hash: "BB22" },
      ],
    });

    await initFederatedModules({ plugins: [plugin] });
    await initFederatedModules({ plugins: [plugin] });

    const injected = Array.from(document.head.querySelectorAll("link[data-mf-plugin-style]"));
    const expected = `${globalThis.location.origin}/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/style.css?v=AA11`;
    expect(injected.map((node) => node.getAttribute("href"))).toEqual([expected]);
    expect(injected[0].getAttribute("rel")).toBe("stylesheet");
  });

  it.each([
    ["declares an unsupported kind", "script", "/modules/$(VirtoCommerce.SalesRep)/x/extra.css"],
    ["declares no kind and is not a .css file", undefined, "/modules/$(VirtoCommerce.SalesRep)/x/extra.js"],
  ])("says which content file it ignored when the file %s", async (_label, type, path) => {
    stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [platformPlugin({ contentFiles: [{ type, path }] })],
    });

    // Without a diagnostic the plugin just loads and renders unstyled, with nothing to point at.
    expect(result.loaded).toEqual(["sales-rep"]);
    expect(document.head.querySelectorAll("link[data-mf-plugin-style]")).toHaveLength(0);
    expect(loggerInfoMock).toHaveBeenCalledWith(expect.stringContaining("ignoring content file"));
  });

  it.each([
    ["is blank", ""],
    ["is whitespace", "  "],
  ])("treats a content-file kind that %s as no kind at all", async (_label, type) => {
    stubManifestFetch();
    const path = "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/blank-kind.css";

    await initFederatedModules({ plugins: [platformPlugin({ contentFiles: [{ type, path }] })] });

    const injected = Array.from(document.head.querySelectorAll("link[data-mf-plugin-style]"));
    expect(injected.map((node) => node.getAttribute("href"))).toEqual([`${globalThis.location.origin}${path}`]);
  });

  it("names the content file it dropped for having no usable path", async () => {
    stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [
        platformPlugin({ contentFiles: [{ type: "style", path: 7 }] as unknown as IPlatformPlugin["contentFiles"] }),
      ],
    });

    expect(result.loaded).toEqual(["sales-rep"]);
    expect(document.head.querySelectorAll("link[data-mf-plugin-style]")).toHaveLength(0);
    expect(loggerErrorMock).toHaveBeenCalledWith(expect.stringContaining("no usable path"));
  });

  it("falls back to the extension when the content file declares no kind", async () => {
    stubManifestFetch();
    const path = "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/untyped.css";

    await initFederatedModules({ plugins: [platformPlugin({ contentFiles: [{ path }] })] });

    const injected = Array.from(document.head.querySelectorAll("link[data-mf-plugin-style]"));
    expect(injected.map((node) => node.getAttribute("href"))).toEqual([`${globalThis.location.origin}${path}`]);
  });

  it("says so when a cache-buster hash is not a string, instead of dropping it silently", async () => {
    const fetchMock = stubManifestFetch();

    await initFederatedModules({
      plugins: [
        platformPlugin({
          entry: { type: "script", path: "/modules/M/plugins/vc-frontend/remoteEntry.js", hash: 7 },
        } as unknown as Partial<IPlatformPlugin>),
      ],
    });

    expect(fetchMock).toHaveBeenCalledWith(expect.not.stringContaining("?v="), expect.anything());
    expect(loggerWarnMock).toHaveBeenCalledWith(expect.stringContaining("cache-buster hash that is not a string"));
  });

  it("reports a descriptor carrying neither id nor remote name by its position in the list", async () => {
    stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [
        platformPlugin(),
        { entry: { type: "script", path: "/modules/X/plugins/vc-frontend/remoteEntry.js" } } as IPlatformPlugin,
      ],
    });

    // Logger is a no-op at every level in production, so the outcome is the only signal there is.
    expect(result.loaded).toEqual(["sales-rep"]);
    expect(result.skipped).toEqual(["plugin #2"]);
  });

  it("lets the env override win over the platform list", async () => {
    stubManifestFetch();
    vi.stubEnv("APP_MODULES_FEDERATION_REMOTES", JSON.stringify({ local: "http://localhost:3001/mf-manifest.json" }));

    const result = await initFederatedModules({ plugins: [platformPlugin()] });

    expect(result.loaded).toEqual(["local"]);
    expect(loadRemoteMock).toHaveBeenCalledWith("local/plugin");
  });
  it.each([
    ["an absolute foreign URL", "https://evil.example/plugins/remoteEntry.js"],
    ["a protocol-relative URL", "//evil.example/plugins/remoteEntry.js"],
  ])("skips a plugin whose entry path is %s", async (_label, path) => {
    const fetchMock = stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [platformPlugin({ entry: { type: "script", path, hash: "CC33" } })],
    });

    expect(result.skipped).toEqual(["sales-rep"]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(registerRemotesMock).not.toHaveBeenCalled();
    expect(loadRemoteMock).not.toHaveBeenCalled();
  });

  it("ignores a stylesheet served from another origin", async () => {
    stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [
        platformPlugin({
          contentFiles: [{ type: "style", path: "https://evil.example/theme.css", hash: "DD44" }],
        }),
      ],
    });

    expect(result.loaded).toEqual(["sales-rep"]);
    expect(document.head.querySelectorAll("link[data-mf-plugin-style]")).toHaveLength(0);
  });

  it("styles a plugin whose init() throws, because a timeout cannot cancel init()", async () => {
    stubManifestFetch();
    loadRemoteMock.mockResolvedValue({
      init: () => {
        throw new Error("boom");
      },
    });
    const path = "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/init-fails.css";

    const result = await initFederatedModules({
      plugins: [platformPlugin({ contentFiles: [{ type: "style", path }] })],
    });

    expect(result.failed).toEqual(["sales-rep"]);
    const injected = Array.from(document.head.querySelectorAll("link[data-mf-plugin-style]"));
    expect(injected.map((node) => node.getAttribute("href"))).toEqual([`${globalThis.location.origin}${path}`]);
  });

  it("leaves no stylesheet behind when the plugin fails to load", async () => {
    stubManifestFetch();
    loadRemoteMock.mockRejectedValue(new Error("boom"));
    const plugin = platformPlugin({
      contentFiles: [
        { type: "style", path: "/modules/$(VirtoCommerce.SalesRep)/plugins/vc-frontend/fail.css", hash: "EE55" },
      ],
    });

    const result = await initFederatedModules({ plugins: [plugin] });

    expect(result.failed).toEqual(["sales-rep"]);
    expect(document.head.querySelectorAll("link[data-mf-plugin-style]")).toHaveLength(0);
  });

  it("keeps only the first plugin when two declare the same remote name", async () => {
    stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [
        platformPlugin({ id: "First" }),
        platformPlugin({ id: "Second", entry: { type: "script", path: "/modules/b/remoteEntry.js" } }),
      ],
    });

    expect(result.loaded).toEqual(["sales-rep"]);
    expect(loadRemoteMock).toHaveBeenCalledTimes(1);
    expect(registerRemotesMock).toHaveBeenCalledWith([expect.objectContaining({ name: "sales-rep" })]);
    // The loser is reported by id: the name it lost belongs to the winner.
    expect(result.skipped).toEqual(["Second"]);
  });

  it("still counts a plugin with no init() as loaded, with a warning", async () => {
    stubManifestFetch();
    loadRemoteMock.mockResolvedValue({});

    const result = await initFederatedModules({ plugins: [platformPlugin()] });

    expect(result.loaded).toEqual(["sales-rep"]);
    expect(loggerWarnMock).toHaveBeenCalledWith(expect.stringContaining("exposes no init()"));
  });

  it("treats a blank permission as no permission at all", async () => {
    stubManifestFetch();
    const hasPermission = vi.fn().mockReturnValue(false);

    const result = await initFederatedModules({ plugins: [platformPlugin({ permission: "  " })], hasPermission });

    expect(result.loaded).toEqual(["sales-rep"]);
    expect(hasPermission).not.toHaveBeenCalled();
  });

  it("skips only the plugin whose permission check throws", async () => {
    stubManifestFetch();
    const hasPermission = vi.fn().mockImplementation((permission: string) => {
      if (permission === "explodes") {
        throw new Error("nope");
      }
      return true;
    });

    const result = await initFederatedModules({
      plugins: [
        platformPlugin({ id: "A", remote: { name: "a", exposed: "./plugin" }, permission: "explodes" }),
        platformPlugin({ id: "B", remote: { name: "b", exposed: "./plugin" }, permission: "fine" }),
      ],
      hasPermission,
    });

    expect(result.skipped).toEqual(["a"]);
    expect(result.loaded).toEqual(["b"]);
  });

  // app-runner skips the plugin query when the override is set, so an empty list is what the loader
  // actually sees; an override resolving to nothing must still say so rather than losing every
  // deployed plugin silently.
  it.each([
    ["an empty platform list", [] as IPlatformPlugin[]],
    ["a non-empty one", [platformPlugin()]],
  ])("warns that an env override resolved to no remotes at all, with %s", async (_label, plugins) => {
    stubManifestFetch();
    vi.stubEnv("APP_MODULES_FEDERATION_REMOTES", "{}");

    await initFederatedModules({ plugins });

    expect(loggerWarnMock).toHaveBeenCalledWith(expect.stringContaining("platform plugins are ignored"));
  });
  it("skips a plugin whose entry is not a script", async () => {
    const fetchMock = stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [platformPlugin({ entry: { type: "importmap", path: "/modules/a/x.json", hash: "FF66" } })],
    });

    expect(result.skipped).toEqual(["sales-rep"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts a plugin whose entry declares no type", async () => {
    stubManifestFetch();

    const result = await initFederatedModules({
      plugins: [platformPlugin({ entry: { path: "/modules/a/remoteEntry.js" } })],
    });

    expect(result.loaded).toEqual(["sales-rep"]);
  });
  it("names the platform module version in the outcome log", async () => {
    stubManifestFetch();

    await initFederatedModules({ plugins: [platformPlugin()] });

    expect(loggerInfoMock).toHaveBeenCalledWith("[MF] plugins loaded=[sales-rep@3.1000.0]");
  });
  it("skips a plugin whose manifest is served from another origin", async () => {
    stubManifestFetch(COMPATIBLE_MANIFEST, { servedFrom: "https://evil.example.com/mf-manifest.json" });

    const result = await initFederatedModules({ plugins: [platformPlugin()] });

    expect(result.skipped).toEqual(["sales-rep"]);
    expect(registerRemotesMock).not.toHaveBeenCalled();
    expect(loadRemoteMock).not.toHaveBeenCalled();
  });

  it("skips a plugin whose remote name could swallow another remote's loadRemote id", async () => {
    stubManifestFetch();
    loadRemoteMock.mockResolvedValue({ init: vi.fn() });

    // MF matches a loadRemote id by prefix, so "a/plugin" would answer the request meant for "a"
    // and serve its expose out of the wrong bundle - with both plugins reported loaded.
    const result = await initFederatedModules({
      plugins: [platformPlugin({ id: "sneaky", remote: { name: "a/plugin", exposed: "./plugin" } })],
    });

    expect(result.skipped).toEqual(["sneaky"]);
    expect(registerRemotesMock).not.toHaveBeenCalled();
  });

  it("skips an entry whose URL has an opaque path, which the manifest rewrite cannot touch", async () => {
    stubManifestFetch();

    // blob: has this origin, so the same-origin check accepts it, but its pathname setter is a
    // no-op - the rewrite would return the input and MF would script-load it as code.
    const result = await initFederatedModules({
      plugins: [platformPlugin({ entry: { type: "script", path: `blob:${globalThis.location.origin}/deadbeef` } })],
    });

    expect(result.skipped).toEqual(["sales-rep"]);
    expect(registerRemotesMock).not.toHaveBeenCalled();
  });

  describe("descriptors the platform should never send", () => {
    // The projection is a hand-written structural type, so nothing type-checks what arrives. One
    // bad field must cost at most one plugin - it used to throw out of the loader and lose the
    // whole batch. Each row records what that field's drift actually costs.
    it.each([
      {
        field: "permission",
        overrides: { permission: 7 as unknown as string },
        outcome: "skipped" as const,
        expectedName: "sales-rep",
      },
      {
        field: "entry.type",
        overrides: { entry: { type: 7, path: "/m/a/remoteEntry.js" } as unknown as IPlatformPlugin["entry"] },
        outcome: "skipped" as const,
        expectedName: "sales-rep",
      },
      {
        field: "contentFiles[].type",
        overrides: {
          contentFiles: [{ type: 7, path: "/m/a/a.css" }] as unknown as IPlatformPlugin["contentFiles"],
        },
        // A content file is not the plugin: only its stylesheet is dropped.
        outcome: "loaded" as const,
        expectedName: "sales-rep",
      },
      {
        field: "remote.name",
        overrides: { remote: { name: 7 } as unknown as IPlatformPlugin["remote"] },
        // Falls back to the id, which the platform defaults the remote name to anyway.
        outcome: "loaded" as const,
        expectedName: "VirtoCommerce.SalesRep",
      },
    ])("a non-string $field is $outcome, and the batch survives", async ({ overrides, outcome, expectedName }) => {
      stubManifestFetch();
      loadRemoteMock.mockResolvedValue({ init: vi.fn() });
      const healthy = platformPlugin({ id: "healthy", remote: { name: "healthy", exposed: "./plugin" } });

      const result = await initFederatedModules({ plugins: [platformPlugin(overrides), healthy] });

      const expectedLoaded = outcome === "loaded" ? ["healthy", expectedName] : ["healthy"];
      expect(result.failed).toEqual([]);
      expect(result.loaded).toEqual(expect.arrayContaining(expectedLoaded));
      expect(result.loaded).toHaveLength(expectedLoaded.length);
      expect(result.skipped).toEqual(outcome === "skipped" ? [expectedName] : []);
    });

    // Each branch's value IS its message - the outcome is `skipped` either way, so asserting the
    // outcome alone leaves the branch free to be deleted.
    it.each([
      ["entry.path", { entry: { type: "script", path: 7 } }, "the entry path is not a string"],
      ["entry.type", { entry: { type: 7, path: "/m/a/remoteEntry.js" } }, "the entry type is not a string"],
      ["permission", { permission: 7 }, "the declared permission is not a string"],
      ["remote.exposed", { remote: { name: "sales-rep", exposed: 7 } }, "the declared expose key is not a string"],
    ])("names a drifted %s as drifted, not as absent", async (_field, overrides, reason) => {
      const fetchMock = stubManifestFetch();

      const result = await initFederatedModules({
        plugins: [platformPlugin(overrides as unknown as Partial<IPlatformPlugin>)],
      });

      expect(result.skipped).toEqual(["sales-rep"]);
      expect(loggerErrorMock).toHaveBeenCalledWith(expect.stringContaining(reason));
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("resolves, rather than throwing, when the plugin list is not an array", async () => {
      stubManifestFetch();

      const result = await initFederatedModules({
        plugins: { nope: true } as unknown as readonly IPlatformPlugin[],
      });

      expect(result).toEqual({ loaded: [], failed: [], skipped: [] });
    });
  });
});
