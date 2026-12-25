import { getFlagIconUrl, outlineUrls, solidUrls } from "@/ui-kit/utilities";
import type { Root } from "postcss";

/** The kit's icons and masks as `url()` writes them in a design: `url("@/ui-kit/icons/solid/circle-mask.svg")`. */
const ICON_URL = /url\(\s*(["']?)@\/ui-kit\/icons\/([\w-]+\/[\w-]+\.svg)\1\s*\)/g;
const ICONS_FOLDER = "icons/";
const FLAG_NAME = /^flags\/(.+)\.svg$/;

// The kit's own maps: a glob here makes the shoppers' chunk export every icon's URL to this one.
export const iconUrls: Record<string, string> = Object.fromEntries(
  Object.entries({ ...solidUrls, ...outlineUrls }).map(([file, url]) => [
    file.slice(file.indexOf(ICONS_FOLDER) + ICONS_FOLDER.length),
    url,
  ]),
);

function findIconUrl(name: string): string | undefined {
  const flag = FLAG_NAME.exec(name)?.[1];

  if (!flag) {
    return iconUrls[name];
  }

  const url = getFlagIconUrl(flag);

  // Every unknown flag gets the same URL, the one of no name.
  return url === getFlagIconUrl() ? undefined : url;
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
