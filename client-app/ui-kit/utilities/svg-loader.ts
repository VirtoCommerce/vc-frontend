import DOMPurify from "dompurify";
import { Logger } from "./logger";

export type SvgLoaderType = () => Promise<string>;

/**
 * One loader per file of an `import.meta.glob(…, { query: "?url" })` map, keyed by the file name without `.svg`.
 * A failed fetch is logged once, as `Failed to load <label>: <file name>`, however many loads wait on it.
 */
export function createSvgLoaders(urls: Record<string, string>, label: string): Map<string, SvgLoaderType> {
  const map = new Map<string, SvgLoaderType>();

  for (const [path, url] of Object.entries(urls)) {
    // eslint-disable-next-line sonarjs/null-dereference -- path is a typed string key; the rule is a false positive here
    const fileName = path.split("/").pop()?.replace(".svg", "");

    if (fileName) {
      // fetch() is not deduped, so without this every instance on a page would issue its own request.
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
            Logger.error(`Failed to load ${label}: ${fileName}`, error);
            throw error;
          });
        return cached;
      });
    }
  }

  return map;
}

/** The sanitized SVG, or "" when there is no loader or the load fails. A named file with no loader is logged here. */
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
  } catch {
    // The loader has logged the failure.
    return "";
  }
}
