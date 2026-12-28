import { getFlagIconUrl, getIconUrl } from "@/ui-kit/utilities";
import type { Root } from "postcss";

/** The kit's icons and masks as `url()` writes them in a design: `url("@/ui-kit/icons/solid/circle-mask.svg")`. */
const ICON_URL = /url\(\s*(["']?)@\/ui-kit\/icons\/([\w-]+\/[\w-]+\.svg)\1\s*\)/g;
const ICON_FILE = /^(solid|outline|flags)\/(.+)\.svg$/;

const URL_READERS: Record<string, (name?: string) => string> = {
  solid: (name) => getIconUrl(name, "solid"),
  outline: (name) => getIconUrl(name, "outline"),
  flags: getFlagIconUrl,
};

function findIconUrl(file: string): string | undefined {
  const [, folder, name] = ICON_FILE.exec(file) ?? [];

  if (!folder) {
    return undefined;
  }

  const getUrl = URL_READERS[folder];
  const url = getUrl(name);

  // Every unknown icon gets the same URL, the one of no name.
  return url === getUrl() ? undefined : url;
}

const svgTexts = new Map<string, Promise<string | undefined>>();

/** An icon's SVG; a failed fetch is not kept, so the next build asks again. */
function loadSvg(name: string): Promise<string | undefined> {
  const url = findIconUrl(name);

  if (!url) {
    return Promise.resolve(undefined);
  }

  let text = svgTexts.get(name);

  if (!text) {
    text = fetch(url)
      .then((response) => (response.ok ? response.text() : undefined))
      .catch(() => undefined)
      .then((value) => {
        if (value === undefined) {
          svgTexts.delete(name);
        }

        return value;
      });
    svgTexts.set(name, text);
  }

  return text;
}

/**
 * The bundled designs name a kit icon by its source path, which only the storefront's build turns into a URL; the
 * theme's CSS lives elsewhere, so the icon goes into it as a `data:` URI. An unknown icon stays as written.
 */
export async function inlineIcons(root: Root): Promise<void> {
  const names = new Set<string>();

  root.walkDecls((node) => {
    for (const [, , name] of node.value.matchAll(ICON_URL)) {
      names.add(name);
    }
  });

  const texts = new Map<string, string>();
  const loaded = await Promise.all([...names].map(async (name) => [name, await loadSvg(name)] as const));

  for (const [name, text] of loaded) {
    if (text !== undefined) {
      texts.set(name, text);
    }
  }

  root.walkDecls((node) => {
    node.value = node.value.replaceAll(ICON_URL, (match, _quote: string, name: string) => {
      const text = texts.get(name);

      return text === undefined ? match : `url("data:image/svg+xml,${encodeURIComponent(text)}")`;
    });
  });
}
