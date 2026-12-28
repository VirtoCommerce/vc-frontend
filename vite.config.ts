import { readFileSync } from "node:fs";
import path from "path";
import graphqlImport from "@rollup/plugin-graphql";
import vue from "@vitejs/plugin-vue";
import browserslistToEsbuild from "browserslist-to-esbuild";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig, loadEnv } from "vite";
import { checker } from "vite-plugin-checker";
import mkcert from "vite-plugin-mkcert";
// Module Federation host config lives in vite.federation.ts.
import { federatedHostPlugin, federatedAlias, federatedDefine, isFederatedHost } from "./vite.federation.js";
import { designFactsDefine, themeFactsDefine } from "./vite.site-builder-design.js";
import { themeSnapshotPlugin } from "./vite.site-builder.js";
import type { ProxyOptions, UserConfig, PluginOption, Rollup } from "vite";

const { version: appVersion } = JSON.parse(readFileSync(path.resolve(__dirname, "package.json"), "utf-8")) as {
  version: string;
};

const graphql = graphqlImport.default ?? graphqlImport;

// Libraries imported only via dynamic import()/defineAsyncComponent; kept out of the eager
// `vendor` chunk so they stay in their own lazy chunks. `@module-federation/*` is reached
// only through the switch-gated dynamic import in app-runner, so deferring it keeps the MF
// runtime out of a `module_federation_enabled: false` eager bundle entirely.
const DEFERRED_LIBS = ["skyflow-js", "barcode-detector", "marked", "nouislider", "sortablejs", "@module-federation"];

const THEME_COMPILER_FOLDER = "/plugins/builder-preview/theme-compiler/";

/**
 * Whether the page reaches the library only through the preview's theme compiler, itself a lazy chunk: Sass, Tailwind,
 * autoprefixer and whatever their next versions depend on.
 */
function isThemeCompilerLib(id: string, getModuleInfo: Rollup.GetModuleInfo): boolean {
  const ids = new Set([id]);

  // The set grows while it is walked, from importer to importer.
  for (const current of ids) {
    if (current.includes(THEME_COMPILER_FOLDER)) {
      continue;
    }

    const info = getModuleInfo(current);

    if (info?.isEntry) {
      return false;
    }

    [...(info?.importers ?? []), ...(info?.dynamicImporters ?? [])].forEach((importer) => ids.add(importer));
  }

  return true;
}

// Everything else from node_modules goes to a single shared eager `vendor` chunk.
function getVendorChunk(id: string, { getModuleInfo }: { getModuleInfo: Rollup.GetModuleInfo }): string | undefined {
  if (!id.includes("node_modules")) {
    return;
  }
  const isDeferredLib = DEFERRED_LIBS.some((lib) => id.includes(`/node_modules/${lib}/`));
  if (isDeferredLib || isThemeCompilerLib(id, getModuleInfo)) {
    return;
  }
  return "vendor";
}

function getProxy(target: ProxyOptions["target"], options: Omit<ProxyOptions, "target"> = {}): ProxyOptions {
  const dontTrustSelfSignedCertificate = false;

  return {
    target,
    changeOrigin: true,
    secure: dontTrustSelfSignedCertificate,
    xfwd: true,
    ...options,
  };
}

// Dev-server CSP frame-ancestors: backend host comes from APP_BACKEND_URL (like the proxy);
// builder.io is a fixed Page Builder host.
function getContentSecurityPolicy(): string {
  // Use origin only — strips a trailing slash/path so the CSP host-source stays valid.
  const backendOrigin = process.env.APP_BACKEND_URL ? new URL(process.env.APP_BACKEND_URL).origin : undefined;
  const frameAncestors = ["'self'", backendOrigin, "https://builder.io"].filter(Boolean);
  return `frame-ancestors ${frameAncestors.join(" ")};`;
}

function getBackendProxy(): Record<string, ProxyOptions> {
  return {
    "^/api": getProxy(process.env.APP_BACKEND_URL),
    "^/graphql": getProxy(process.env.APP_BACKEND_URL, { ws: true }),
    "^/ucp": getProxy(process.env.APP_BACKEND_URL),
    "^/connect/(authorize|session|token)": getProxy(process.env.APP_BACKEND_URL),
    "^/revoke/token": getProxy(process.env.APP_BACKEND_URL),
    "^/\\.well-known/(openid-configuration|oauth-authorization-server|oauth-protected-resource|jwks|ucp)": getProxy(
      process.env.APP_BACKEND_URL,
    ),
    "^/cms-content": getProxy(process.env.APP_BACKEND_URL),
    // Federated plugin artifacts, so the platform discovery path is exercisable locally. Scoped to
    // the plugin folder rather than all of /modules, which serves every module's static files.
    "^/modules/.*/plugins/vc-frontend/": getProxy(process.env.APP_BACKEND_URL),
    "^/externalsignin": getProxy(process.env.APP_BACKEND_URL),
    "^/signin-oidc": getProxy(process.env.APP_BACKEND_URL),
    "^/signin-google": getProxy(process.env.APP_BACKEND_URL),
  };
}

function getBackendHostname(): string | undefined {
  try {
    return process.env.APP_BACKEND_URL ? new URL(process.env.APP_BACKEND_URL).hostname : undefined;
  } catch {
    return undefined;
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }): UserConfig => {
  const isServe = command == "serve" && mode !== "test";
  // CI runs vite-node scripts (check-locales, check:designs) that load this config but need no HTTPS. mkcert
  // would fetch its binary through the unauthenticated GitHub API there and fail the job on its rate limit.
  const shouldUseMkcert = isServe && !process.env.CI;

  // https://stackoverflow.com/a/66389044
  process.env = {
    ...process.env,
    ...loadEnv(mode, process.cwd(), "APP_"),
    APP_VERSION: appVersion,
  };

  return {
    envPrefix: "APP_",
    publicDir: "./client-app/public",
    plugins: [
      shouldUseMkcert
        ? mkcert({
            force: true,
            savePath: path.resolve(__dirname, ".certificates"),
            keyFileName: "private.pem",
            certFileName: "public.pem",
          })
        : undefined,
      vue(),
      // Module Federation host — empty when the theme's module_federation_enabled is false (see vite.federation.ts).
      ...federatedHostPlugin(),
      ...themeSnapshotPlugin({ devDomain: mode === "development" ? getBackendHostname() : undefined }),
      graphql() as PluginOption,
      isServe
        ? checker({
            enableBuild: false,
            typescript: true,
            vueTsc: {
              tsconfigPath: path.resolve(__dirname, "tsconfig.app.json"),
            },
          })
        : undefined,
      process.env.GENERATE_BUNDLE_MAP
        ? (visualizer({
            filename: path.resolve(__dirname, "artifacts/bundle-map.html"),
            brotliSize: true,
            gzipSize: true,
            sourcemap: true,
          }) as PluginOption)
        : undefined,
    ],
    assetsInclude: ["**/*.svg"],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "client-app"),
        // Host provides the shared facade — resolves @vc-frontend/core to real source.
        ...federatedAlias(__dirname),
      },
    },
    define: {
      // https://vue-i18n.intlify.dev/guide/advanced/optimization.html#reduce-bundle-size-with-feature-build-flags
      __VUE_I18N_FULL_INSTALL__: true,
      __VUE_I18N_LEGACY_API__: false,
      ...federatedDefine(),
      ...designFactsDefine(),
      ...themeFactsDefine(),
    },
    build: {
      target: browserslistToEsbuild(),
      emptyOutDir: true,
      sourcemap: true,
      // Icon SVGs (ui-kit/icons, VcIcon) and drawn empty-state SVGs (ui-kit/images/empty-states, VcEmptyView) must
      // stay real assets fetched on demand, never inlined as data: URIs into the eager registries.
      assetsInlineLimit: (filePath) => (/\/ui-kit\/(icons|images\/empty-states)\//.test(filePath) ? false : undefined),
      rollupOptions: {
        output: {
          // In an MF host the plugin owns chunking of shared packages and their fallbacks; a catch-all
          // `vendor` chunk would pull them in and create a load cycle. See
          // https://github.com/module-federation/vite#%EF%B8%8F-codesplitting-is-managed-by-the-plugin
          manualChunks: isFederatedHost() ? undefined : getVendorChunk,
        },
      },
    },
    optimizeDeps: {
      exclude: ["swiper/vue", "swiper/types"],
    },
    server: {
      port: 3000,
      cors: true,
      headers: {
        "Content-Security-Policy": getContentSecurityPolicy(),
        "Cross-Origin-Resource-Policy": "cross-origin",
        "Cross-Origin-Embedder-Policy": "unsafe-none",
      },
      proxy: getBackendProxy(),
    },
    // Mirrors server.proxy so a production build can be smoke-tested against the backend
    // via `yarn preview` — the canonical way to run the MF host locally. (`yarn dev` also
    // works, incl. HMR for plugins that share @apollo/client — see
    // client-app/core/federation/scenarios/s2-develop-locally.md, 2.1.)
    preview: {
      port: 3000,
      cors: true,
      proxy: getBackendProxy(),
    },
    css: {
      preprocessorOptions: {
        scss: {
          quietDeps: true,
        },
      },
    },
  };
});
