/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "warn",
      comment:
        "This dependency is part of a circular relationship. You might want to revise " +
        "your solution (i.e. use dependency inversion, make sure the modules have a single responsibility) ",
      from: {},
      to: {
        circular: true,
      },
    },
    {
      name: "no-orphans",
      comment:
        "This is an orphan module - it's likely not used (anymore?). Either use it or " +
        "remove it. If it's logical this module is an orphan (i.e. it's a config file), " +
        "add an exception for it in your dependency-cruiser configuration. By default " +
        "this rule does not scrutinize dot-files, TypeScript declaration " +
        "files (.d.ts), tsconfig.json and some of the babel and webpack configs.",
      severity: "warn",
      from: {
        orphan: true,
        pathNot: [
          "(^|/)[.][^/]+[.](js|cjs|mjs|ts|json)$", // dot files
          "[.]d[.][cm]?ts$", // TypeScript declaration files
          "(^|/)tsconfig[.]json$", // TypeScript config
          "(^|/)(babel|webpack)[.]config[.](js|cjs|mjs|ts|json)$", // other configs
          "(^|/)public/", // static assets served by URL (e.g. service workers)
          "^client-app/designs/[^/]+/design[.]ts$", // design folders, loaded by import.meta.glob
        ],
      },
      to: {},
    },
    {
      name: "no-deprecated-core",
      comment:
        "A module depends on a node core module that has been deprecated. Find an alternative - these are " +
        "bound to exist - node doesn't deprecate lightly.",
      severity: "warn",
      from: {},
      to: {
        dependencyTypes: ["core"],
        path: [
          "^(v8/tools/codemap)$",
          "^(v8/tools/consarray)$",
          "^(v8/tools/csvparser)$",
          "^(v8/tools/logreader)$",
          "^(v8/tools/profile_view)$",
          "^(v8/tools/profile)$",
          "^(v8/tools/SourceMap)$",
          "^(v8/tools/splaytree)$",
          "^(v8/tools/tickprocessor-driver)$",
          "^(v8/tools/tickprocessor)$",
          "^(node-inspect/lib/_inspect)$",
          "^(node-inspect/lib/internal/inspect_client)$",
          "^(node-inspect/lib/internal/inspect_repl)$",
          "^(async_hooks)$",
          "^(punycode)$",
          "^(domain)$",
          "^(constants)$",
          "^(sys)$",
          "^(_linklist)$",
          "^(_stream_wrap)$",
        ],
      },
    },
    {
      name: "not-to-deprecated",
      comment:
        "This module uses a (version of an) npm module that has been deprecated. Either upgrade to a later " +
        "version of that module, or find an alternative. Deprecated modules are a security risk.",
      severity: "warn",
      from: {},
      to: {
        dependencyTypes: ["deprecated"],
      },
    },
    {
      name: "no-non-package-json",
      severity: "error",
      comment:
        "This module depends on an npm package that isn't in the 'dependencies' section of your package.json. " +
        "That's problematic as the package either (1) won't be available on live (2 - worse) will be " +
        "available on live with an non-guaranteed version. Fix it by adding the package to the dependencies " +
        "in your package.json.",
      from: {},
      to: {
        dependencyTypes: ["npm-no-pkg", "npm-unknown"],
      },
    },
    {
      name: "not-to-unresolvable",
      comment:
        "This module depends on a module that cannot be found ('resolved to disk'). If it's an npm " +
        "module: add it to your package.json. In all other cases you likely already know what to do.",
      severity: "error",
      from: {},
      to: {
        couldNotResolve: true,
        // Types-only export of vite, reached by a triple-slash reference in env.d.ts.
        pathNot: "^vite/client$",
      },
    },
    {
      name: "no-duplicate-dep-types",
      comment:
        "Likely this module depends on an external ('npm') package that occurs more than once " +
        "in your package.json i.e. bot as a devDependencies and in dependencies. This will cause " +
        "maintenance problems later on.",
      severity: "warn",
      from: {},
      to: {
        moreThanOneDependencyType: true,
        // as it's pretty common to have a type import be a type only import
        // _and_ (e.g.) a devDependency - don't consider type-only dependency
        // types for this rule
        dependencyTypesNot: ["type-only"],
      },
    },

    /* rules you might want to tweak for your specific situation: */

    {
      name: "not-to-spec",
      comment:
        "This module depends on a spec (test) file. The sole responsibility of a spec file is to test code. " +
        "If there's something in a spec that's of use to other modules, it doesn't have that single " +
        "responsibility anymore. Factor it out into (e.g.) a separate utility/ helper or a mock.",
      severity: "error",
      from: {},
      to: {
        path: "[.](spec|test)[.](js|mjs|cjs|ts|ls|coffee|litcoffee|coffee[.]md)$",
      },
    },
    {
      name: "not-to-dev-dep",
      severity: "error",
      comment:
        "This module depends on an npm package from the 'devDependencies' section of your " +
        "package.json. It looks like something that ships to production, though. To prevent problems " +
        "with npm packages that aren't there on production declare it (only!) in the 'dependencies'" +
        "section of your package.json. If this module is development only - add it to the " +
        "from.pathNot re of the not-to-dev-dep rule in the dependency-cruiser configuration",
      from: {
        path: "^(client-app)",
        pathNot: [
          "[.](spec|test|test-d|mock)[.](js|mjs|cjs|ts|ls|coffee|litcoffee|coffee[.]md)$",
          // Tailwind config: the build reads it, and only the Site Builder theme compiler's chunk bundles it
          "^client-app/ui-kit/tailwind-preset[.]ts$",
        ],
      },
      to: {
        dependencyTypes: ["npm-dev"],
        // type only dependencies are not a problem as they don't end up in the
        // production code or are ignored by the runtime.
        dependencyTypesNot: ["type-only"],
        pathNot: ["node_modules/@types/"],
      },
    },
    {
      name: "optional-deps-used",
      severity: "info",
      comment:
        "This module depends on an npm package that is declared as an optional dependency " +
        "in your package.json. As this makes sense in limited situations only, it's flagged here. " +
        "If you're using an optional dependency here by design - add an exception to your" +
        "dependency-cruiser configuration.",
      from: {},
      to: {
        dependencyTypes: ["npm-optional"],
      },
    },
    {
      name: "peer-deps-used",
      comment:
        "This module depends on an npm package that is declared as a peer dependency " +
        "in your package.json. This makes sense if your package is e.g. a plugin, but in " +
        "other cases - maybe not so much. If the use of a peer dependency is intentional " +
        "add an exception to your dependency-cruiser configuration.",
      severity: "warn",
      from: {},
      to: {
        dependencyTypes: ["npm-peer"],
      },
    },
    {
      name: "no-module-to-host-internal",
      comment:
        "A module reached into a host '_internal/' folder. Those are private: once a module " +
        "depends on one, the host can no longer restyle its own chrome without breaking it - and " +
        "a module that ships as a Module Federation plugin cannot follow the host's refactors at " +
        "all. Contribute through an extension point instead (see shared/common/composables/" +
        "extensionRegistry/README.md). The two push-messages links are known debt; do not add more.",
      severity: "error",
      from: {
        path: "^client-app/modules/",
        pathNot: [
          "^client-app/modules/push-messages/components/link-push-messages[.]vue$",
          "^client-app/modules/push-messages/components/link-push-messages-mobile[.]vue$",
        ],
      },
      to: {
        path: "/_internal/",
      },
    },
    {
      name: "no-host-to-returns-internals",
      comment:
        "The host reached past 'modules/returns/index.ts'. The module contributes its own UI " +
        "through the extension registry, so its entry point is the only surface the host needs.",
      severity: "error",
      from: {
        pathNot: "^client-app/modules/returns/",
      },
      to: {
        path: "^client-app/modules/returns/",
        pathNot: "^client-app/modules/returns/index[.]ts$",
      },
    },
    {
      name: "no-ui-kit-to-host",
      comment:
        "ui-kit imported something from the rest of client-app. ui-kit is the lowest layer and is becoming " +
        "a separate package, so it can't depend on the theme: use ui-kit's own types and helpers, or take " +
        "a theme service through the uiKit plugin options.",
      severity: "error",
      from: {
        path: "^client-app/ui-kit/",
      },
      to: {
        path: "^client-app/",
        pathNot: "^client-app/ui-kit/",
      },
    },
    {
      name: "no-host-to-ui-kit-internals",
      comment:
        "A file outside ui-kit imported a ui-kit file past its public entries. Once ui-kit is a package, " +
        "every such file becomes package API. Import from @/ui-kit, its components / atoms / molecules / " +
        "organisms / templates, composables, constants, enums, presets, types or utilities index, or an asset in " +
        "icons, images, locales or styles; add a missing export to the index. Tests and stories are exempt.",
      severity: "error",
      from: {
        path: "^client-app/",
        pathNot: [
          "^client-app/ui-kit/",
          "[.](test|test-d|stories)[.]ts$",
          "/__tests__/",
          // builds a theme with the storefront's Tailwind config: ui-kit's preset, which no public entry exports
          "^client-app/plugins/builder-preview/theme-compiler/tailwind[.]ts$",
        ],
      },
      to: {
        path: "^client-app/ui-kit/",
        pathNot: [
          "^client-app/ui-kit/index[.]ts$",
          "^client-app/ui-kit/(components|composables|constants|enums|presets|utilities)/index[.]ts$",
          "^client-app/ui-kit/components/(atoms|molecules|organisms|templates)/index[.]ts$",
          "^client-app/ui-kit/types/index[.]d[.]ts$",
          "^client-app/ui-kit/(icons|images|locales|styles)/",
        ],
      },
    },
  ],
  options: {
    // Type-only imports are part of the graph: they are the coupling that breaks when ui-kit or a
    // module moves to its own package.
    tsPreCompilationDeps: true,
    // The generated @vc-frontend/core type contract and its checks, its build/versioning scripts and
    // their .d.mts sidecars, the plugin scaffolder and module check, and the /codegen and /testing
    // entries never run in the storefront.
    // The contract legitimately imports peer packages (vue, @apollo/client, …), the scripts
    // import the rollup toolchain and semver, and /testing imports vue-i18n as a consumer
    // peer — all resolved from the ROOT package.json, not the facade's, and none of it is in
    // the app dependency graph.
    exclude: {
      path: "client-app/core-api/(contract/|contract-checks/|[^/]+[.]d[.][cm]ts$|build-types\\.mjs$|codegen\\.mjs$|bump-version\\.mjs$|contract-versioning\\.mjs$|create-plugin\\.mjs$|plugin-module\\.mjs$|testing\\.mjs$)",
    },
    doNotFollow: {
      path: "node_modules",
    },
    tsConfig: {
      fileName: "tsconfig.app.json",
    },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
      mainFields: ["module", "main", "types", "typings"],
    },
    reporterOptions: {
      dot: {
        collapsePattern: "node_modules/(@[^/]+/[^/]+|[^/]+)",
      },
      archi: {
        collapsePattern: "^(packages|src|lib|app|bin|test(s?)|spec(s?))/[^/]+|node_modules/(@[^/]+/[^/]+|[^/]+)",
      },
      text: {
        highlightFocused: true,
      },
    },
  },
};
// generated: dependency-cruiser@16.0.0 on 2024-01-18T18:07:53.520Z
