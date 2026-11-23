import { createSvgLoaders, loadSanitizedSvg } from "./svg-loader";

// Drawn empty-state icons: 512 × 512 masters, each with its own circle plate. Like the kit icons they ship as
// hashed static files and are fetched on demand.
const emptyIconUrls = import.meta.glob<string>("../images/empty-states/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
});

const loaders = createSvgLoaders(emptyIconUrls);

export function loadEmptyIconRaw(name?: string): Promise<string> {
  return loadSanitizedSvg(name ? loaders.get(name) : undefined, name, "empty-state icon");
}
