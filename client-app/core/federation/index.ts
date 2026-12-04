import { loadRemote, registerPlugins, registerRemotes } from "@module-federation/enhanced/runtime";
import { globals } from "@/core/globals";
import { Logger } from "@/core/utilities";
import { CONTRIBUTIONS_FORMAT } from "@/core-api/manifest-format.mjs";
import { version as CORE_VERSION } from "@/core-api/package.json";
import { applyContributions, releaseContributions } from "./contributions/declare";
import { isGloballyTrue } from "./contributions/evaluate";
import { PLACEHOLDER_META_KEY } from "./contributions/placeholder";
import { expirePendingAfter, setPluginStatus } from "./contributions/status";
import { checkHostCompatibility } from "./version-gate";
import type { IAppliedContributionsType } from "./contributions/declare";
import type { IConditionContextType } from "./contributions/evaluate";
import type { IPluginContributionsType } from "./contributions/types";
import type { RouteRecordRaw, Router } from "vue-router";

/**
 * Host-side loader for Module Federation plugins. For each configured
 * remote: read its manifest, version-check it, `loadRemote` its declared expose, and
 * call `init()`. Plugins bind to the host's live services via the shared facade.
 * - Version safety: an incompatible remote is skipped before any of its code runs.
 * - Isolation: one bad remote can't abort the others; outcomes are logged/returned.
 * - Every plugin step is time-budgeted, and the budget follows who waits. Boot waits only for a
 *   `blocksBoot` plugin, so only those get the tight knobs (manifestTimeoutMs, loadTimeoutMs — the
 *   latter bounds load and init separately; one such remote may take up to `runBudgetMs`).
 *   bootstrap.ts holds a BOOT_BACKSTOP_MS above that sum PLUS an env remote's plugin.json read — a
 *   backstop that fires only when these budgets malfunction or the loader chunk fetch itself hangs. The backstop invariant test holds the sum. Every other plugin
 *   loads after boot with nobody waiting, so a slow network must not cost it: its steps get only
 *   deferredTimeoutMs, a cap against a request that never settles.
 * Discovery has two sources: the platform's plugin list (xAPI `store.plugins`, fetched by the
 * caller) and `APP_MODULES_FEDERATION_REMOTES`, which wins when set so a local remote is never
 * overridden by what the backend serves. The harness ships no built-in remote.
 */

/** The contract every federated plugin's declared expose must satisfy. */
interface IFederatedPlugin {
  init?: () => void | Promise<void>;
}

interface IRemoteDescriptor {
  name: string;
  /** Manifest URL, never remoteEntry.js — see the ".json" rule in resolveEnvRemotes. */
  entry: string;
  /** MF expose key: "./Module" by the platform's default, "./plugin" from our scaffold. */
  exposed: string;
  permission?: string;
  styles: string[];
  /**
   * Env descriptors may legitimately live on another origin (see isAllowedRemoteUrl); platform
   * descriptors may not. Carried on the descriptor because isCompatible re-checks the manifest
   * RESPONSE url and cannot otherwise tell the two sources apart.
   */
  allowCrossOrigin?: boolean;
  /** The platform module's version, for logs only — compatibility rides on requiredHostVersion. */
  version?: string;
  /** Env remotes only: the built `plugin.json` beside the manifest, whose `contributions` are optional. */
  pluginJsonUrl?: string;
  /** Platform remotes only: served inline by `store.plugins`. */
  inlineContributions?: string;
}

/**
 * One plugin as xAPI projects it (`store.plugins`); structural so the loader stays off the core
 * GraphQL layer. Nothing checks it against the query: only `id` is required, so a renamed or
 * dropped field still compiles and costs plugins at runtime. The asString guards below are the
 * only enforcement.
 */
export interface IPlatformPlugin {
  id: string;
  version?: string | null;
  permission?: string | null;
  entry?: { type?: string | null; path?: string | null; hash?: string | null } | null;
  contentFiles?: readonly ({ type?: string | null; path?: string | null; hash?: string | null } | null)[] | null;
  remote?: { name?: string | null; exposed?: string | null } | null;
  /** JSON text. */
  contributions?: string | null;
}

/** Subset of the MF manifest the host reads before executing plugin code. */
interface IRemoteManifest {
  metaData?: {
    requiredHostVersion?: string;
  };
}

export interface IFederatedLoadResult {
  loaded: string[];
  failed: string[];
  /** Skipped because incompatible with this host, manifest unreadable, or the configured entry URL is invalid. */
  skipped: string[];
}

export interface IFederatedLoaderOptions {
  /** What the platform advertises for this store; ignored when the env override is set. */
  plugins?: readonly IPlatformPlugin[];
  /**
   * xAPI does not filter the list per user, so a declared permission is evaluated here. This is a
   * UX and latency filter, NOT an authorization boundary: the bundle is fetched by an injected
   * <script> that carries no credentials, so its code and stylesheets stay publicly readable by
   * URL. Each plugin's data access has to be authorized by the backend on its own.
   * No callback + declared permission => skipped.
   */
  hasPermission?: (permission: string) => boolean;
  /**
   * Budget for reading one remote's manifest JSON, and an env remote's plugin.json; exceeded =>
   * skipped (fail closed). Applies to a `blocksBoot` plugin's manifest; deferred plugins use
   * deferredTimeoutMs.
   */
  manifestTimeoutMs?: number;
  /**
   * Budget for the load phase AND (separately) the init phase of one `blocksBoot` remote;
   * exceeded => failed. Raising the defaults may need bootstrap.ts's BOOT_BACKSTOP_MS raised too;
   * the backstop invariant test says when.
   */
  loadTimeoutMs?: number;
  /**
   * Cap on each step (manifest, load, init) of a plugin boot does not wait for. Not a latency
   * budget: it only stops a request that never settles from holding the plugin pending forever.
   */
  deferredTimeoutMs?: number;
  /** Evaluates declared `when` conditions. Without it, settings read as unset and `can` uses `hasPermission`. */
  conditionContext?: IConditionContextType;
}

// Exported for the invariant test only (bootstrap's backstop must exceed their sum).
export const DEFAULT_MANIFEST_TIMEOUT_MS = 5_000;
export const DEFAULT_LOAD_TIMEOUT_MS = 8_000;
export const DEFAULT_DEFERRED_TIMEOUT_MS = 30_000;

/** Slack past a pending plugin's run budget before its held boxes are released; the run's own budgets settle it first. */
export const PENDING_GRACE_MS = 2_000;

/** The longest one remote's run may legally take: its manifest, then load and init, budgeted separately. */
export function runBudgetMs(manifestTimeoutMs: number, loadTimeoutMs: number): number {
  return manifestTimeoutMs + 2 * loadTimeoutMs;
}

/** Distinguishes a budget expiry from the work's own failure (see raceWithLateLogging). */
class TimeoutError extends Error {}

async function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(`${label} timed out after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * withTimeout, plus: when the BUDGET (not the work) is what failed, the work keeps
 * running detached — its eventual settlement is logged either way, so a "failed"
 * outcome is never silently contradicted (late success) and the real cause of a late
 * failure is not discarded in favor of the synthetic timeout error. A work promise
 * that rejects on its own is NOT double-logged — the caller's catch owns that error.
 */
async function raceWithLateLogging<T>(work: Promise<T>, ms: number, label: string, lateNote: string): Promise<T> {
  try {
    return await withTimeout(work, ms, label);
  } catch (error) {
    if (error instanceof TimeoutError) {
      work
        .then(() => Logger.warn(`[MF] ${label} completed after its budget - ${lateNote}`))
        .catch((lateError) => Logger.warn(`[MF] ${label} failed after its budget`, lateError));
    }
    throw error;
  }
}

/**
 * The env override is the only cross-origin path, so its entry must not be downgradable: https
 * only, with http allowed solely for localhost development. Platform entries answer to
 * isSameOrigin instead.
 * NOTE: either way this validates the MANIFEST url only. The manifest then declares its own
 * remoteEntry.js/chunk URLs, which loadRemote fetches as-is — they are NOT re-checked, so a
 * same-origin manifest can still point at code elsewhere. Whoever controls the manifest is
 * trusted to choose its code URLs.
 */
function isAllowedRemoteUrl(entry: string): boolean {
  let url: URL;
  try {
    url = new URL(entry);
  } catch {
    return false;
  }
  if (url.protocol === "https:") {
    return true;
  }
  // URL.hostname keeps the brackets for IPv6 literals, hence "[::1]".
  const isLocalhost = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  return url.protocol === "http:" && isLocalhost;
}

interface IResolvedRemotes {
  remotes: IRemoteDescriptor[];
  /** Names whose configured entry failed validation — reported as `skipped`, never silently dropped. */
  invalidNames: string[];
}

/**
 * MF resolves a loadRemote id by PREFIX (`id.startsWith(remote.name)`, then the rest is the expose),
 * so a name containing "/" can swallow another remote's request: with remotes "a" and "a/plugin",
 * `loadRemote("a/plugin/Module")` matches "a" first and serves expose "./plugin/Module" out of ITS
 * bundle - one plugin's code never runs while both are reported loaded. The exact-string duplicate
 * check cannot see that, and neither can MF's own (it dedupes by exact name too).
 */
const SAFE_REMOTE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Assumed on the env path only — no env descriptor declares an expose key. */
const SCAFFOLD_EXPOSE_KEY = "./plugin";
const PLATFORM_EXPOSE_KEY = "./Module";
const MF_MANIFEST_FILE = "mf-manifest.json";
const PLUGIN_JSON_FILE = "plugin.json";
const PLATFORM_SCRIPT_ENTRY_TYPE = "script";
const PLATFORM_STYLE_FILE_TYPE = "style";

/**
 * Parses and validates APP_MODULES_FEDERATION_REMOTES: a string, an allowed https/localhost URL,
 * and it must contain ".json" — the MF runtime picks manifest-vs-remoteEntry by that substring
 * (isPureRemoteEntry does `!entry.includes(".json")`), so a manifest URL without it passes the
 * version gate and is then <script>-loaded as JS, failing far from the cause. The platform path
 * satisfies the same rule by building MF_MANIFEST_FILE; keep it that way.
 */
function resolveEnvRemotes(): IResolvedRemotes | undefined {
  const resolved: IResolvedRemotes = { remotes: [], invalidNames: [] };
  const raw = import.meta.env.APP_MODULES_FEDERATION_REMOTES;
  if (!raw) {
    // Unset -> platform list. Set but unusable still returns below, so a typo surfaces as
    // skips rather than being papered over by whatever the backend serves.
    return undefined;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    Logger.error("[MF] APP_MODULES_FEDERATION_REMOTES is not valid JSON; ignoring", error);
    return resolved;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    Logger.error("[MF] APP_MODULES_FEDERATION_REMOTES must be a JSON object of remote name -> manifest URL; ignoring");
    return resolved;
  }

  for (const [name, value] of Object.entries(parsed)) {
    // Keys were never validated here, so "" was accepted and registered as a nameless remote.
    if (!SAFE_REMOTE_NAME.test(name)) {
      Logger.error(`[MF] Skipping remote "${name}": a remote name must match ${String(SAFE_REMOTE_NAME)}`);
      resolved.invalidNames.push(name);
      continue;
    }
    if (typeof value !== "string") {
      Logger.error(`[MF] Skipping remote "${name}": entry must be a string URL`);
      resolved.invalidNames.push(name);
      continue;
    }
    if (!isAllowedRemoteUrl(value)) {
      Logger.error(`[MF] Skipping remote "${name}": entry must be an https URL (http only for localhost)`);
      resolved.invalidNames.push(name);
      continue;
    }
    if (!/\.json/.test(value)) {
      Logger.error(
        `[MF] Skipping remote "${name}": entry must be a manifest JSON URL containing ".json" (e.g. .../mf-manifest.json) — the MF runtime script-loads other URLs as a remoteEntry`,
      );
      resolved.invalidNames.push(name);
      continue;
    }
    resolved.remotes.push({
      name,
      entry: value,
      exposed: SCAFFOLD_EXPOSE_KEY,
      styles: [],
      allowCrossOrigin: true,
      pluginJsonUrl: siblingUrl(value, PLUGIN_JSON_FILE),
    });
  }
  return resolved;
}

/**
 * The platform serves plugin files from the storefront's own origin, so that — not the scheme — is
 * the check for a platform entry. `toAbsoluteUrl` ignores its base for an already-absolute or
 * protocol-relative path, so without this a descriptor could name any host.
 */
function isSameOrigin(url: string): boolean {
  try {
    return new URL(url).origin === globalThis.location.origin;
  } catch {
    return false;
  }
}

/**
 * Descriptor fields are backend data behind a hand-written structural type, not codegen — a
 * non-string arriving here (schema drift, a bad module) must cost one plugin, not throw out of
 * the batch and lose every plugin with it.
 */
function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** The `$(ModuleId)` token in a platform path must survive verbatim — the platform's routes contain it. */
function toAbsoluteUrl(path: string): string | undefined {
  try {
    return new URL(path, globalThis.location.origin).toString();
  } catch {
    return undefined;
  }
}

/** The file beside `fileUrl`. The query is dropped: it belongs to the other file. */
function siblingUrl(fileUrl: string, fileName: string): string {
  const url = new URL(fileUrl);
  const path = url.pathname;
  url.pathname = path.slice(0, path.lastIndexOf("/") + 1) + fileName;
  url.search = "";
  return url.toString();
}

/**
 * The platform sets no Cache-Control on these files, so `?v={hash}` is the only freshness signal.
 * A hash that is present but unreadable therefore costs more than it looks like it does.
 */
function withCacheBuster(url: string, hash?: unknown): string {
  const value = asString(hash);
  if (!value) {
    if (hash != null) {
      Logger.warn(`[MF] ignoring a cache-buster hash that is not a string, for ${url}`);
    }
    return url;
  }
  const result = new URL(url);
  result.searchParams.set("v", value);
  return result.toString();
}

/**
 * `true` for a stylesheet, otherwise the kind to report. No kind falls back to the extension, the
 * way no entry.type falls back to "script": the platform declares the field optional and a dropped
 * stylesheet is invisible - the plugin loads and renders unstyled with nothing to point at. Blank
 * counts as no kind; a non-string is a declaration we cannot read, so it stays a drop.
 */
function styleKindOf(filePath: string, rawType: unknown): true | string {
  const isDeclared = rawType != null && !(typeof rawType === "string" && rawType.trim() === "");
  const isStyle = isDeclared
    ? asString(rawType)?.trim().toLowerCase() === PLATFORM_STYLE_FILE_TYPE
    : filePath.toLowerCase().endsWith(".css");
  if (isStyle) {
    return true;
  }
  if (!isDeclared) {
    return "(none declared)";
  }
  return `"${typeof rawType === "string" ? rawType : JSON.stringify(rawType)}"`;
}

function collectStyles(plugin: IPlatformPlugin): string[] {
  const styles: string[] = [];
  for (const file of Array.isArray(plugin.contentFiles) ? plugin.contentFiles : []) {
    const filePath = asString(file?.path);
    if (!filePath) {
      Logger.error(`[MF] Plugin "${String(plugin?.id)}": ignoring a content file with no usable path`);
      continue;
    }
    const kind = styleKindOf(filePath, file?.type);
    if (kind !== true) {
      Logger.info(`[MF] Plugin "${String(plugin?.id)}": ignoring content file "${filePath}" of kind ${kind}`);
      continue;
    }
    const url = toAbsoluteUrl(filePath);
    if (!url || !isSameOrigin(url)) {
      Logger.error(`[MF] Ignoring stylesheet "${filePath}" of plugin "${plugin.id}": not same-origin`);
      continue;
    }
    styles.push(withCacheBuster(url, file?.hash));
  }
  return styles;
}

const STYLE_MARKER = "data-mf-plugin-style";

/**
 * No cascade fence here yet: the host's CSS is layered and reserves `plugins` for this sheet
 * (VCST-5760), but it is still linked unlayered, so it beats every layered host style except a
 * layered `!important`. The marker attribute doubles as the dedupe key, so a second boot adds nothing.
 */
function injectStyles(urls: string[]): void {
  const present = new Set(
    Array.from(document.head.querySelectorAll(`link[${STYLE_MARKER}]`), (node) => node.getAttribute(STYLE_MARKER)),
  );
  for (const href of urls) {
    if (present.has(href)) {
      continue;
    }
    present.add(href);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.setAttribute(STYLE_MARKER, href);
    link.href = href;
    document.head.append(link);
  }
}

/**
 * Only a script entry is an MF remote; anything else would be loaded as one by mistake. An absent
 * type is accepted, because the platform declares the field optional; a non-string one never
 * reaches here (nonStringFieldReason rejects the descriptor first).
 */
function isLoadableEntryType(declared: unknown, name: string): boolean {
  const type = asString(declared)?.trim().toLowerCase();
  if (type && type !== PLATFORM_SCRIPT_ENTRY_TYPE) {
    Logger.error(`[MF] Skipping plugin "${name}": entry type "${type}" is not supported`);
    return false;
  }
  return true;
}

/**
 * A platform entry path becomes the URL of the manifest beside it, or nothing.
 *
 * Two rules, both fail-closed. Same-origin, because a platform descriptor may only name the
 * storefront's own origin. And http(s) AFTER the rewrite, because rewriting to mf-manifest.json is
 * what puts ".json" in the entry and MF picks manifest-vs-remoteEntry by that substring: a URL with
 * an OPAQUE path (blob:, whose origin IS this origin, so the same-origin check accepts it) makes the
 * pathname setter a documented no-op, so the rewrite returns its input unchanged and MF would
 * script-load the entry as code. Checking the protocol here makes the ".json" rule true by
 * construction rather than by luck.
 */
function toPlatformManifestUrl(path: string, name: string): string | undefined {
  const entryUrl = toAbsoluteUrl(path);
  if (!entryUrl || !isSameOrigin(entryUrl)) {
    Logger.error(`[MF] Skipping plugin "${name}": entry "${path}" is not same-origin`);
    return undefined;
  }
  const manifestUrl = siblingUrl(entryUrl, MF_MANIFEST_FILE);
  if (!/^https?:$/.test(new URL(manifestUrl).protocol)) {
    Logger.error(`[MF] Skipping plugin "${name}": entry "${path}" is not an http(s) URL`);
    return undefined;
  }
  return manifestUrl;
}

/**
 * Why the descriptor is rejected outright rather than read past: asString maps a non-string to
 * undefined, which every reader downstream takes for "absent" — a dropped permission would then
 * read as "no permission required". Undefined and drifted must not look alike.
 */
function nonStringFieldReason(plugin: IPlatformPlugin): string | undefined {
  if (plugin?.entry?.path != null && typeof plugin.entry.path !== "string") {
    return "the entry path is not a string";
  }
  if (plugin?.entry?.type != null && typeof plugin.entry.type !== "string") {
    return "the entry type is not a string";
  }
  if (plugin?.permission != null && typeof plugin.permission !== "string") {
    return "the declared permission is not a string";
  }
  // remote.name is NOT checked here: falling back to the id is the platform's own default.
  if (plugin?.remote?.exposed != null && typeof plugin.remote.exposed !== "string") {
    return "the declared expose key is not a string";
  }
  return undefined;
}

/**
 * The platform serves `remoteEntry.js`; the gate needs the manifest beside it, so the entry is
 * rewritten. A plugin shipping no manifest fails the gate and is skipped.
 */
function resolvePlatformRemotes(plugins: readonly IPlatformPlugin[]): IResolvedRemotes {
  const resolved: IResolvedRemotes = { remotes: [], invalidNames: [] };

  const seen = new Set<string>();

  // Not `?? []`: a non-array (schema drift, a bad gateway) is not iterable and would throw out of
  // the whole loader — the batch must survive whatever shape arrives.
  for (const [index, plugin] of (Array.isArray(plugins) ? plugins : []).entries()) {
    const name = asString(plugin?.remote?.name) || asString(plugin?.id) || "";
    const path = asString(plugin?.entry?.path);
    if (!SAFE_REMOTE_NAME.test(name)) {
      // Reported under whatever identifies it, so the outcome summary never drops a plugin
      // silently; one carrying neither id nor remote name has only its position to be named by.
      const label = asString(plugin?.id) || name || `plugin #${index + 1}`;
      Logger.error(`[MF] Skipping plugin "${label}": remote name "${name}" must match ${String(SAFE_REMOTE_NAME)}`);
      resolved.invalidNames.push(label);
      continue;
    }
    const drifted = nonStringFieldReason(plugin);
    if (drifted) {
      Logger.error(`[MF] Skipping plugin "${name}": ${drifted}`);
      resolved.invalidNames.push(name);
      continue;
    }
    if (!path) {
      Logger.error(`[MF] Skipping plugin "${name}": the platform declared no entry path`);
      resolved.invalidNames.push(name);
      continue;
    }
    if (!isLoadableEntryType(plugin?.entry?.type, name)) {
      resolved.invalidNames.push(name);
      continue;
    }
    const manifestUrl = toPlatformManifestUrl(path, name);
    if (!manifestUrl) {
      resolved.invalidNames.push(name);
      continue;
    }
    // Claimed only now: a descriptor rejected above must not hold a name against a later, valid
    // plugin. Registering a name twice is a no-op in the MF runtime (no `force` — see
    // registerRemotes below), so the second descriptor's code would never execute while the load
    // loop still ran per descriptor and reported it loaded. The loser is reported by id instead,
    // since the name itself belongs to the winner.
    if (seen.has(name)) {
      Logger.error(`[MF] Skipping plugin "${String(plugin?.id)}": remote name "${name}" is already taken`);
      resolved.invalidNames.push(asString(plugin?.id) || name);
      continue;
    }
    seen.add(name);
    resolved.remotes.push({
      name,
      entry: withCacheBuster(manifestUrl, plugin?.entry?.hash),
      exposed: asString(plugin?.remote?.exposed) || PLATFORM_EXPOSE_KEY,
      permission: asString(plugin?.permission),
      styles: collectStyles(plugin),
      version: asString(plugin?.version),
      inlineContributions: asString(plugin?.contributions),
    });
  }
  return resolved;
}

/** Env wins when set — a local remote must not be replaced by whatever the backend serves. */
function resolveRemotes(plugins: readonly IPlatformPlugin[]): IResolvedRemotes {
  const env = resolveEnvRemotes();
  if (!env) {
    return resolvePlatformRemotes(plugins);
  }
  // Logged whatever the count: app-runner skips the plugin query whenever the override is set, so
  // `plugins` is always empty here and a count-gated line could never fire. An override resolving
  // to nothing would then lose every deployed plugin without a word.
  const notice = `[MF] APP_MODULES_FEDERATION_REMOTES is set, so platform plugins are ignored; it resolved to ${env.remotes.length} remote(s)`;
  if (env.remotes.length === 0) {
    Logger.warn(notice);
  } else {
    Logger.info(notice);
  }
  return env;
}

/**
 * Every name ONE `addRoute` call would claim at root level. vue-router computes
 * `isRootAdd = !originalRecord` and recurses into `children` before assigning it, so each named
 * child is a root add too and evicts its namesake — checking only the top-level `name` would let
 * `{ name: "Mine", children: [{ name: "Checkout" }] }` through.
 */
function claimedRouteNames(record: unknown, into: NonNullable<RouteRecordRaw["name"]>[] = []) {
  if (!record || typeof record !== "object") {
    return into;
  }
  const { name, children } = record as { name?: unknown; children?: unknown };
  if (typeof name === "string" || typeof name === "symbol") {
    into.push(name);
  }
  for (const child of Array.isArray(children) ? children : []) {
    claimedRouteNames(child, into);
  }
  return into;
}

/** Set for the synchronous span of a plugin's init() so a refusal names the right plugin. */
let initingPlugin: string | undefined;

/**
 * `router.addRoute` evicts whatever root-level route already carries the new record's name —
 * vue-router calls `removeRoute` for it, and its own warning is dev-only. A plugin naming its
 * route `Checkout` would take the host's page over in silence, so refuse the eviction.
 *
 * Installed ONCE for the whole load+init phase, not per plugin: plugins are loaded and initialised
 * concurrently, so a per-plugin save/restore captures whatever `addRoute` it observed — which is
 * the PREVIOUS plugin's wrapper — and hands that back on the way out, leaving the host router
 * permanently guarded by a closure belonging to one plugin while the next plugin ran unguarded.
 * Covering the whole phase also covers a remote's module scope, which executes during loadRemote,
 * before any init() is called.
 *
 * Both overloads add at root level: `addRoute(record)` and `addRoute(parentName, record)`. What it
 * still does not cover is a claim made after the phase ends — see "Security and trust" in the README.
 */
function installRouteGuard(): () => void {
  const router: Router | undefined = globals.router;
  if (!router) {
    return () => {};
  }
  /**
   * The host's routes as of right now. `hasRoute` alone is not enough to protect them: a plugin can
   * `removeRoute("Checkout")` and then add its own under that name, and by the time the add is
   * checked the name IS free. remove-then-add is not a contrived shape either — the host's own
   * builder-preview plugin does exactly that (plugins/builder-preview/builder-preview.plugin.ts).
   * A name added DURING this phase is not in here, so a plugin may still remove its own routes.
   */
  const placeholderOwner = (name: unknown): string | undefined => {
    const owner = router.getRoutes().find((route) => route.name === name)?.meta?.[PLACEHOLDER_META_KEY];
    return typeof owner === "string" ? owner : undefined;
  };
  // A placeholder is its declaring plugin's to replace, and only from that plugin's own init().
  const hostRouteNames = new Set(
    router
      .getRoutes()
      .filter((route) => route.meta?.[PLACEHOLDER_META_KEY] === undefined)
      .map((route) => route.name)
      .filter((name) => name !== undefined),
  );
  // initingPlugin is set for the synchronous span of init() only; a claim made from a continuation
  // after that cannot be attributed to one plugin.
  const who = () => (initingPlugin ? `"${initingPlugin}"` : "a plugin");

  // Captured unbound and applied with the router as receiver, so the host gets its own methods
  // back - restoring a bound copy would leave them permanently replaced.
  const originalAdd = router.addRoute as (...args: unknown[]) => () => void;
  const originalRemove = router.removeRoute as (...args: unknown[]) => void;

  const guardedAdd = (...args: unknown[]) => {
    // Which argument holds the record is decided as vue-router decides it (isRouteName), not by
    // argument count: `addRoute(record, undefined)` passes two arguments but the record is first.
    const [first, second] = args;
    const record = typeof first === "string" || typeof first === "symbol" ? second : first;
    // An unattributed claim (module scope, or after an await in init) cannot prove it owns a placeholder.
    const taken = claimedRouteNames(record).find(
      (claimed) =>
        hostRouteNames.has(claimed) ||
        (router.hasRoute(claimed) && (initingPlugin === undefined || placeholderOwner(claimed) !== initingPlugin)),
    );
    if (taken !== undefined) {
      const owner = placeholderOwner(taken);
      Logger.error(
        owner === undefined
          ? `[MF] ${who()} tried to replace the existing route "${String(taken)}" - refused`
          : `[MF] ${who()} tried to take the route "${String(taken)}" declared by "${owner}" - refused; a declared route must be added synchronously from its own plugin's init()`,
      );
      return () => {};
    }
    return originalAdd.apply(router, args);
  };

  const guardedRemove = (...args: unknown[]) => {
    const target = args[0] as RouteRecordRaw["name"];
    if (target !== undefined && hostRouteNames.has(target)) {
      Logger.error(`[MF] ${who()} tried to remove the host route "${String(target)}" - refused`);
      return;
    }
    return originalRemove.apply(router, args);
  };

  router.addRoute = guardedAdd;
  router.removeRoute = guardedRemove;
  return () => {
    // Only undo our own install: a plugin that replaced a method itself keeps what it chose, and
    // restoring blindly would resurrect a wrapper the plugin deliberately shadowed.
    if (router.addRoute === guardedAdd) {
      router.addRoute = originalAdd;
    }
    if (router.removeRoute === guardedRemove) {
      router.removeRoute = originalRemove;
    }
  };
}

/**
 * `plugin.init()` — called ON the module, so a module shaped `{ services, init() { this.services } }`
 * (the natural form of the platform's default `./Module` expose) keeps its receiver. Passing the
 * detached function would make `this` undefined and report the plugin failed with no hint why.
 */
async function runInit(name: string, plugin: IFederatedPlugin, budgetMs: number): Promise<void> {
  let started: void | Promise<void>;
  initingPlugin = name;
  try {
    started = plugin.init?.();
  } finally {
    initingPlugin = undefined;
  }
  await raceWithLateLogging(Promise.resolve(started), budgetMs, `plugin "${name}" init`, "state is indeterminate");
}

/** Post-redirect rule, per discovery source — see the `allowCrossOrigin` note on IRemoteDescriptor. */
function isResponseOriginAllowed(remote: IRemoteDescriptor, url: string): boolean {
  return remote.allowCrossOrigin ? isAllowedRemoteUrl(url) : isSameOrigin(url);
}

/**
 * GETs one of a remote's JSON files within `timeoutMs`. Throws on a timeout, a non-2xx status, a body
 * that is not JSON, or a response served from where the remote's source does not allow.
 */
async function fetchRemoteJson(
  remote: IRemoteDescriptor,
  url: string,
  timeoutMs: number,
  file: string,
): Promise<unknown> {
  const read = async (): Promise<unknown> => {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      // Aborts the actual network request; withTimeout below bounds the whole step
      // even if a fetch implementation ignores the signal.
      signal: AbortSignal.timeout(timeoutMs),
    });
    // The descriptor was checked, the response was not: redirects are followed, so an entry can
    // still land somewhere its source does not allow. Each source keeps ITS OWN rule — a
    // platform entry must stay same-origin, an env entry must stay https (or loopback http) —
    // because demanding same-origin here would kill the env override, whose whole purpose is
    // cross-origin. A redirect within the source's own rule stays allowed.
    const servedFrom = asString(response.url);
    if (servedFrom && !isResponseOriginAllowed(remote, servedFrom)) {
      throw new Error(`${file} for "${remote.name}" was served from ${servedFrom}, which its source does not allow`);
    }
    if (!response.ok) {
      throw new Error(`${file} HTTP ${response.status}`);
    }
    return (await response.json()) as unknown;
  };
  return await withTimeout(read(), timeoutMs, `${file} fetch for "${remote.name}"`);
}

/**
 * Sets `v` in a remoteEntry URL, which may be relative, keeping its other parameters and its fragment.
 */
function withEntryVersion(remoteEntry: string, version: string): string {
  const hashIndex = remoteEntry.indexOf("#");
  const beforeHash = hashIndex === -1 ? remoteEntry : remoteEntry.slice(0, hashIndex);
  const fragment = hashIndex === -1 ? "" : remoteEntry.slice(hashIndex);
  const queryIndex = beforeHash.indexOf("?");
  const path = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex === -1 ? "" : beforeHash.slice(queryIndex + 1));
  params.set("v", version);
  return `${path}?${params.toString()}${fragment}`;
}

/**
 * The runtime builds the remoteEntry URL from the manifest's `metaData.remoteEntry`, so the `?v` on
 * the manifest URL never reaches it, and remoteEntry.js is the one file of a plugin build that keeps
 * its name. Without this, a copy cached before the module's last deploy imports chunks that are gone.
 */
function versionRemoteEntry<T extends { remoteSnapshot: object; manifestUrl?: string; from: string }>(args: T): T {
  const { remoteSnapshot, manifestUrl } = args;
  if (args.from !== "manifest" || !manifestUrl || !("remoteEntry" in remoteSnapshot)) {
    return args;
  }
  const { remoteEntry } = remoteSnapshot;
  let version: string | null = null;
  try {
    version = new URL(manifestUrl, globalThis.location?.href).searchParams.get("v");
  } catch {
    return args;
  }
  if (!version || typeof remoteEntry !== "string" || !remoteEntry) {
    return args;
  }
  return { ...args, remoteSnapshot: { ...remoteSnapshot, remoteEntry: withEntryVersion(remoteEntry, version) } };
}

/** Manifests the contract gate has read, by entry URL, until the MF runtime asks for them. */
const gatedManifests = new Map<string, unknown>();
let isManifestReuseInstalled = false;

/**
 * The runtime fetches the manifest again on loadRemote. The platform sets no Cache-Control on it, so
 * that second request is a full round-trip on the critical path, and it would skip the response-origin
 * check fetchRemoteJson makes. Serve it the copy the gate already read instead.
 */
function installManifestReuse(): void {
  if (isManifestReuseInstalled) {
    return;
  }
  isManifestReuseInstalled = true;
  try {
    registerPlugins([
      {
        name: "vc-gated-manifest-reuse",
        fetch(url: string) {
          if (!gatedManifests.has(url)) {
            return undefined;
          }
          const manifest = gatedManifests.get(url);
          gatedManifests.delete(url);
          return Promise.resolve(
            new Response(JSON.stringify(manifest), { headers: { "content-type": "application/json" } }),
          );
        },
      },
      {
        name: "vc-versioned-remote-entry",
        loadRemoteSnapshot: versionRemoteEntry,
      },
    ]);
  } catch (error) {
    Logger.warn(
      "[MF] could not install the runtime hooks - manifests are fetched again and remoteEntry.js is not versioned",
      error,
    );
  }
}

/**
 * CONTRACT GATE (version gate 1 of 2 — see version-gate.ts and the README). Fetches
 * the remote manifest (plain JSON — no code execution) and checks its declared
 * `requiredHostVersion` (semver version or range) against the host's core version.
 * Skips on incompatibility, malformed requirement, manifest read failure, or
 * timeout — all fail closed. Shared-library versions (vue, apollo, ...) are compared
 * separately by the SHARED-DEPENDENCY GATE at loadRemote() time, which today only logs a mismatch (VCST-6330).
 */
async function isCompatible(remote: IRemoteDescriptor, manifestTimeoutMs: number): Promise<boolean> {
  try {
    const manifest = (await fetchRemoteJson(remote, remote.entry, manifestTimeoutMs, "manifest")) as IRemoteManifest;

    const compatibility = checkHostCompatibility(CORE_VERSION, manifest.metaData?.requiredHostVersion);
    if (!compatibility.ok) {
      Logger.warn(`[MF] Skipping "${remote.name}": ${compatibility.reason}`);
      return false;
    }
    gatedManifests.set(remote.entry, manifest);
    return true;
  } catch (error) {
    Logger.error(`[MF] Could not read/validate manifest for "${remote.name}" (${remote.entry})`, error);
    return false;
  }
}

/**
 * Log a summary so a vanished plugin is never silent during development. Logger is a no-op in
 * production for every level, so failed/skipped plugins leave no prod signal at all; reporting
 * them to Application Insights is an open follow-up, see TODO.md.
 */
function reportOutcome(result: IFederatedLoadResult, versions?: ReadonlyMap<string, string>): void {
  const { loaded, failed, skipped } = result;
  const label = (name: string): string => {
    const version = versions?.get(name);
    return version ? `${name}@${version}` : name;
  };
  if (failed.length === 0 && skipped.length === 0) {
    // Happy path: no prod noise (Logger is a no-op in production builds). But a plugin
    // author running the prescribed local flow (build --mode=development + preview,
    // where Logger IS live) otherwise gets zero confirmation their remote loaded —
    // invisible for extension-point-only plugins that render no route. One positive
    // line closes that gap.
    if (loaded.length > 0) {
      Logger.info(`[MF] plugins loaded=[${loaded.map(label).join(", ")}]`);
    }
    return;
  }
  Logger.warn(
    `[MF] plugins loaded=${loaded.length} failed=[${failed.map(label).join(", ")}] skipped=[${skipped.map(label).join(", ")}]`,
  );
}

type ContributionsReadType = { ok: true; contributions?: IPluginContributionsType } | { ok: false; reason: string };

function toContributions(
  body: unknown,
  readOptional: (reason: string) => ContributionsReadType,
): ContributionsReadType {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return readOptional("not a JSON object");
  }
  const { format } = body as { format?: unknown };
  if (format === undefined) {
    return readOptional("the file carries no `format`");
  }
  if (format !== CONTRIBUTIONS_FORMAT) {
    // Not optional even for an env remote: it declared, in a format this host cannot read.
    return {
      ok: false,
      reason: `its contributions are format ${JSON.stringify(format)}, this host reads ${CONTRIBUTIONS_FORMAT}`,
    };
  }
  return { ok: true, contributions: body as IPluginContributionsType };
}

function readInlineContributions(json: string): ContributionsReadType {
  let body: unknown;
  try {
    body = JSON.parse(json);
  } catch {
    return { ok: false, reason: "its inline contributions are not valid JSON" };
  }
  return toContributions(body, (reason) => ({ ok: false, reason: `its inline contributions are unusable: ${reason}` }));
}

/** An env remote's `plugin.json` is optional: a missing one, or one without `contributions`, declares nothing. */
async function readContributions(remote: IRemoteDescriptor, timeoutMs: number): Promise<ContributionsReadType> {
  if (remote.inlineContributions !== undefined) {
    return readInlineContributions(remote.inlineContributions);
  }
  const url = remote.pluginJsonUrl;
  if (!url) {
    return { ok: true };
  }
  const readOptional = (reason: string): ContributionsReadType => {
    Logger.info(`[MF] "${remote.name}": no declared contributions (${reason})`);
    return { ok: true };
  };
  try {
    const body = await fetchRemoteJson(remote, url, timeoutMs, "plugin.json");
    const contributions = (body as { contributions?: unknown } | null)?.contributions;
    if (contributions === undefined) {
      return readOptional("its plugin.json declares none");
    }
    return toContributions(contributions, readOptional);
  } catch (error) {
    return readOptional(error instanceof Error ? error.message : String(error));
  }
}

interface IRunBudgetsType {
  manifestTimeoutMs: number;
  loadTimeoutMs: number;
}

interface IPreparedRemoteType {
  remote: IRemoteDescriptor;
  applied?: IAppliedContributionsType;
  budgets: IRunBudgetsType;
}

export interface IPreparedFederationType {
  result: IFederatedLoadResult;
  versions: ReadonlyMap<string, string>;
  /** Asked for it with `blocksBoot`; boot waits for their `init()`. */
  blocking: IPreparedRemoteType[];
  /** Everything else; boot does not wait for their code. */
  deferred: IPreparedRemoteType[];
}

function skip(result: IFederatedLoadResult, name: string, reason: string): void {
  result.skipped.push(name);
  setPluginStatus(name, "skipped", reason);
}

type DeclaredType = { applied?: IAppliedContributionsType } | { skipReason: string };

/** The plugin-level `when`, then the entries. Never throws: one bad declaration costs its own plugin only. */
function declareContributions(
  name: string,
  contributions: IPluginContributionsType | undefined,
  context: IConditionContextType,
  router: Router | undefined,
): DeclaredType {
  if (!contributions) {
    return {};
  }
  try {
    if (!isGloballyTrue(contributions.when, context)) {
      const skipReason = `its declared \`when\` is false (${JSON.stringify(contributions.when)})`;
      Logger.info(`[MF] Skipping "${name}": ${skipReason}`);
      return { skipReason };
    }
    return { applied: router ? applyContributions(name, contributions, context, router) : undefined };
  } catch (error) {
    // Only `format` is checked before this, so a malformed entry or a path the router rejects lands here.
    Logger.error(`[MF] Skipping "${name}": its contributions could not be applied`, error);
    const message = error instanceof Error ? error.message : String(error);
    return { skipReason: `its contributions could not be applied: ${message}` };
  }
}

/** Phase A: permission → declarations → plugin-level `when`, before any plugin code. Never rejects. */
export async function prepareFederatedModules(options?: IFederatedLoaderOptions): Promise<IPreparedFederationType> {
  const manifestTimeoutMs = options?.manifestTimeoutMs ?? DEFAULT_MANIFEST_TIMEOUT_MS;
  const blockingBudgets: IRunBudgetsType = {
    manifestTimeoutMs,
    loadTimeoutMs: options?.loadTimeoutMs ?? DEFAULT_LOAD_TIMEOUT_MS,
  };
  const deferredTimeoutMs = options?.deferredTimeoutMs ?? DEFAULT_DEFERRED_TIMEOUT_MS;
  const deferredBudgets: IRunBudgetsType = { manifestTimeoutMs: deferredTimeoutMs, loadTimeoutMs: deferredTimeoutMs };
  const result: IFederatedLoadResult = { loaded: [], failed: [], skipped: [] };
  const prepared: IPreparedFederationType = {
    result,
    versions: new Map(),
    blocking: [],
    deferred: [],
  };

  const { remotes, invalidNames } = resolveRemotes(options?.plugins ?? []);
  // Config-invalid remotes count as skipped so they surface through the same loud
  // summary log as version-gate skips — never a silent drop.
  invalidNames.forEach((name) => skip(result, name, "its descriptor is invalid"));
  prepared.versions = new Map(
    remotes.filter((remote) => remote.version).map((remote) => [remote.name, remote.version as string]),
  );

  const context: IConditionContextType = options?.conditionContext ?? {
    setting: () => undefined,
    themeSetting: () => undefined,
    isAuthenticated: false,
    can: (permission) => options?.hasPermission?.(permission) ?? false,
  };

  const permitted = remotes.filter((remote) => {
    const permission = remote.permission?.trim();
    try {
      if (!permission || options?.hasPermission?.(permission)) {
        return true;
      }
      Logger.info(`[MF] Skipping "${remote.name}": requires permission "${permission}"`);
      skip(result, remote.name, `requires permission "${permission}"`);
    } catch (error) {
      // Host-supplied callback: one bad evaluation must cost one plugin, not the batch.
      Logger.error(`[MF] Skipping "${remote.name}": the permission check threw`, error);
      skip(result, remote.name, "the permission check threw");
    }
    return false;
  });

  const reads = await Promise.all(
    permitted.map(async (remote) => ({ remote, read: await readContributions(remote, manifestTimeoutMs) })),
  );
  const router: Router | undefined = globals.router;
  for (const { remote, read } of reads) {
    if (!read.ok) {
      Logger.error(`[MF] Skipping "${remote.name}": ${read.reason}`);
      skip(result, remote.name, read.reason);
      continue;
    }
    const declared = declareContributions(remote.name, read.contributions, context, router);
    if ("skipReason" in declared) {
      skip(result, remote.name, declared.skipReason);
      continue;
    }
    const blocksBoot = read.contributions?.blocksBoot === true;
    const budgets = blocksBoot ? blockingBudgets : deferredBudgets;
    setPluginStatus(remote.name, "pending");
    expirePendingAfter(remote.name, runBudgetMs(budgets.manifestTimeoutMs, budgets.loadTimeoutMs) + PENDING_GRACE_MS);
    const entry = { remote, applied: declared.applied, budgets };
    if (blocksBoot) {
      prepared.blocking.push(entry);
    } else {
      prepared.deferred.push(entry);
    }
  }
  return prepared;
}

/** CONTRACT GATE → `init()` for one plugin. Never rejects. */
async function runRemote(entry: IPreparedRemoteType, prepared: IPreparedFederationType): Promise<void> {
  const { remote, applied } = entry;
  const { manifestTimeoutMs, loadTimeoutMs } = entry.budgets;
  const { result } = prepared;
  const settle = (state: "loaded" | "failed" | "skipped", reason?: string) => {
    result[state].push(remote.name);
    if (applied && globals.router) {
      releaseContributions(applied, globals.router, state === "loaded");
    }
    setPluginStatus(remote.name, state, reason);
  };

  if (!(await isCompatible(remote, manifestTimeoutMs))) {
    settle("skipped", "its manifest failed the contract gate or could not be read");
    return;
  }
  installManifestReuse();
  try {
    // No `force`: re-registering a known name is already a silent no-op in the MF runtime, while
    // `force` tears the remote down first (module cache, global entry name, share scope) and a
    // second boot would then re-run the plugin's module scope and its init().
    registerRemotes([{ name: remote.name, entry: remote.entry }]);
  } catch (error) {
    Logger.error(`[MF] registerRemotes failed for "${remote.name}"`, error);
    settle("failed", "it could not be registered");
    return;
  }
  try {
    // Load and init are raced SEPARATELY: a timed-out plugin's init() is never
    // invoked - the timeout is real containment for the init phase. Neither phase
    // can be CANCELLED though: a loadRemote that resolves after its budget has
    // still executed the remote's module scope (top-level side effects like a CSS
    // import), and an init() that started keeps running — raceWithLateLogging logs
    // both late settlements so the "failed" outcome is never silently contradicted.
    const plugin = await raceWithLateLogging(
      loadRemote<IFederatedPlugin>(`${remote.name}/${remote.exposed.replace(/^\.\//, "")}`),
      loadTimeoutMs,
      `plugin "${remote.name}" load`,
      "its module scope has executed (init() is NOT called); state is indeterminate",
    );
    // loadRemote is declared `Promise<T | null>`. Today the runtime only resolves a truthy
    // errorLoadRemote failover and re-throws otherwise, but "no module delivered" must never
    // count as loaded if that changes.
    if (plugin === null) {
      throw new Error(`plugin "${remote.name}" load resolved to null - no module was delivered`);
    }
    // BEFORE init(), not after: a timeout does not cancel init(), so whatever it registered
    // synchronously stays. Withholding the sheets then left the plugin's page live and
    // UNSTYLED - strictly worse than an orphan <link> on a plugin that never renders. The
    // plugin's own chunk CSS already arrived during loadRemote and could not be withheld either.
    injectStyles(remote.styles);
    if (plugin.init) {
      await runInit(remote.name, plugin, loadTimeoutMs);
    } else {
      // Most likely the platform's default "./Module" expose against the admin-shell
      // contract; its module scope ran, but nothing registered anything.
      Logger.warn(`[MF] "${remote.name}" exposes no init() — nothing was registered`);
    }
    settle("loaded");
  } catch (error) {
    Logger.error(`[MF] Failed to load federated plugin "${remote.name}"`, error);
    settle("failed", error instanceof Error ? error.message : String(error));
  }
}

export interface ILoadingFederationType {
  /** The `blocksBoot` plugins settled: what boot waits for. */
  blocking: Promise<void>;
  /** Every plugin settled. Never rejects. */
  all: Promise<IFederatedLoadResult>;
}

/** Phase B: manifest gate, `loadRemote`, `init()`, concurrently under one route guard (see installRouteGuard). */
export function loadPreparedModules(prepared: IPreparedFederationType): ILoadingFederationType {
  if (prepared.blocking.length + prepared.deferred.length === 0) {
    if (prepared.result.skipped.length > 0) {
      reportOutcome(prepared.result, prepared.versions);
    }
    return { blocking: Promise.resolve(), all: Promise.resolve(prepared.result) };
  }
  const releaseRouteGuard = installRouteGuard();
  const blockingRuns = prepared.blocking.map((entry) => runRemote(entry, prepared));
  const deferredRuns = prepared.deferred.map((entry) => runRemote(entry, prepared));
  const blocking = Promise.all(blockingRuns).then(() => undefined);
  const all = Promise.allSettled([...blockingRuns, ...deferredRuns]).then(() => {
    releaseRouteGuard();
    reportOutcome(prepared.result, prepared.versions);
    return prepared.result;
  });
  return { blocking, all };
}

/**
 * Registers and initializes every configured, compatible federated plugin. Resolves
 * once all have settled and returns the outcome. Never rejects — isolation is total.
 */
export async function initFederatedModules(options?: IFederatedLoaderOptions): Promise<IFederatedLoadResult> {
  return loadPreparedModules(await prepareFederatedModules(options)).all;
}
