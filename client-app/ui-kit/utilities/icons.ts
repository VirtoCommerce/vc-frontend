import { resolveIconName } from "./icon-aliases";
import { createSvgLoaders, loadSanitizedSvg } from "./svg-loader";

export type IconVariantType = "solid" | "outline";

// Icons are emitted as hashed static asset files (not JS chunks) and fetched on demand.
// The eager registry below holds only tiny name -> URL strings; it grows linearly with the
// icon count, so if the outline set ever reaches ~5k+, split this registry into its own
// async chunk instead of keeping it in the app-wide eager entry.
export const solidUrls = import.meta.glob<string>("../icons/solid/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
});

export const outlineUrls = import.meta.glob<string>("../icons/outline/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
});

const solidMap = createSvgLoaders(solidUrls, "icon");
const outlineMap = createSvgLoaders(outlineUrls, "icon");

// Transitional: the `icon_variant` setting lets clients keep the legacy solid look while migrating to
// outline; it is slated for removal, after which outline is the forced default (drop the setting
// plumbing and keep this hard-defaulted to "outline").
let defaultIconVariant: IconVariantType = "outline";

export function setDefaultIconVariant(variant: IconVariantType): void {
  defaultIconVariant = variant;
}

export function resolveIcon(
  name?: string,
  variant?: IconVariantType,
): { loader?: () => Promise<string>; isOutline: boolean } {
  if (!name) {
    return { isOutline: false };
  }

  const effectiveVariant = variant ?? defaultIconVariant;
  const canonicalName = resolveIconName(name);

  if (effectiveVariant === "solid") {
    // Aliases are one-directional (legacy name -> Lucide name), so the solid branch matches the
    // raw name (solid files keep legacy names). A Lucide-named icon requested as solid whose only
    // solid asset lives under a legacy name won't match here and falls through to outline below
    // (variant="solid" is best-effort: an icon with no solid asset renders its outline glyph).
    if (solidMap.has(name)) {
      return { loader: solidMap.get(name), isOutline: false };
    }
    if (outlineMap.has(canonicalName)) {
      return { loader: outlineMap.get(canonicalName), isOutline: true };
    }
    return { isOutline: false };
  }

  if (outlineMap.has(canonicalName)) {
    return { loader: outlineMap.get(canonicalName), isOutline: true };
  }
  // Transitional: outline→solid fallback bridges names that lack an outline asset yet; removable
  // once every used icon has an outline glyph (same migration phase as aliases + the setting).
  if (solidMap.has(name)) {
    return { loader: solidMap.get(name), isOutline: false };
  }
  return { isOutline: true };
}

export async function loadIconRaw(
  name?: string,
  variant?: IconVariantType,
): Promise<{ raw: string; isOutline: boolean }> {
  const { loader, isOutline } = resolveIcon(name, variant);

  return { raw: await loadSanitizedSvg(loader, name, "icon"), isOutline };
}
