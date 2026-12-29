/// <reference types="vite/client" />
/// <reference types="@types/gtag.js" />
/// <reference types="@types/google.maps" />

interface Window {
  gtag: Gtag.Gtag;
  google: typeof google;
  dataLayer: Array<unknown>;
}

/** Whether this build is an MF host (`module_federation_enabled`); see vite.federation.ts. */
declare const __MF_HOST__: boolean;

/** The breakpoints and design tokens a custom section's CSS can use; built by vite.site-builder-design.ts. */
declare const __SB_DESIGN_FACTS__: import("./shared/static-content/custom-sections/design-facts").IDesignFacts;

/** Every icon name `VcIcon` draws; built by vite.site-builder-design.ts, read only by the preview's catalog. */
declare const __SB_ICON_NAMES__: string[];
/** Every icon name `VcShape` takes as its mask; built by vite.site-builder-design.ts. */
declare const __SB_MASK_NAMES__: string[];
/** The most elements an icon of `VcIcon`'s set draws, its own `svg` included. */
declare const __SB_ICON_ELEMENTS__: number;
/** What the preview's theme compiler bakes in; built by vite.site-builder-design.ts. */
declare const __SB_THEME_FACTS__: {
  /** `tailwind.config.ts`'s own `theme.extend`. */
  tailwindExtend: NonNullable<import("tailwindcss").Config["theme"]>["extend"];
  /** Every block a theme's block file may be named after, sorted. */
  blocks: string[];
  /** The blocks of ui-kit's components, sorted: their rules go in `vc.design.kit`. */
  kitBlocks: string[];
  /** The browsers the storefront supports, as browserslist names them: `chrome 120`. */
  browsers: string[];
};

interface ImportMetaEnv {
  /** JSON map of remote name -> mf-manifest.json URL. Inlined at BUILD time (see core/federation/README.md). */
  readonly APP_MODULES_FEDERATION_REMOTES?: string;
  /** Host app version from the root package.json. Set in vite.config.ts. */
  readonly APP_VERSION: string;
}
