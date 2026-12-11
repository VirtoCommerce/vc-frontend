import DOMPurify from "dompurify";
import { Logger } from "./logger";

export type SvgLoaderType = () => Promise<string>;

/** One loader per file of an `import.meta.glob(…, { query: "?url" })` map, keyed by the file name without `.svg`. */
export function createSvgLoaders(urls: Record<string, string>): Map<string, SvgLoaderType> {
  const map = new Map<string, SvgLoaderType>();

  for (const [path, url] of Object.entries(urls)) {
    // eslint-disable-next-line sonarjs/null-dereference -- path is a typed string key; the rule is a false positive here
    const fileName = path.split("/").pop()?.replace(".svg", "");

    if (fileName) {
      // Memoize per icon: import() was deduped by the module cache, fetch() is not,
      // so without this every icon instance on a page would issue its own request.
      let cached: Promise<string> | undefined;

      map.set(fileName, () => {
        cached ??= fetch(url)
          .then((response) => {
            if (!response.ok) {
              throw new Error(`HTTP ${response.status} for ${url}`);
            }
            return response.text();
          })
          .catch((error: unknown) => {
            // Don't cache failures — allow a retry on the next render.
            cached = undefined;
            throw error;
          });
        return cached;
      });
    }
  }

  return map;
}

/** The sanitized SVG, or "" (logged as `Failed to load <label>: <name>`) when there is no loader or the load fails. */
export async function loadSanitizedSvg(
  loader: SvgLoaderType | undefined,
  name: string | undefined,
  label: string,
): Promise<string> {
  if (!loader) {
    if (name) {
      Logger.error(`Failed to load ${label}: ${name}`);
    }

    return "";
  }

  try {
    return DOMPurify.sanitize(await loader());
  } catch (error) {
    Logger.error(`Failed to load ${label}: ${name}`, error);

    return "";
  }
}
