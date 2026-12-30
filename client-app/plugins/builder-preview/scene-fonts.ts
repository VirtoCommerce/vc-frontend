import { Logger } from "@/core/utilities/logger";
import { toAbsoluteCssUrls } from "./absolute-urls";

/** Under the 10 seconds the designer waits for an answer, with time left for the rest of it. */
const FONTS_WAIT_MS = 4000;
const LOG_SCOPE = "[builder-preview]";
const FONT_FACE_REGEX = /@font-face\s*\{[^}]*\}/gi;
const FONT_URL_REGEX = /url\(\s*["']?(https?:[^"')\s]+)["']?\s*\)/i;
const UNICODE_RANGE_REGEX = /unicode-range\s*:\s*([^;}]+)/i;
const RANGE_REGEX = /^u\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i;

/** One time limit for all the fonts of an answer. */
export function getFontsSignal(): AbortSignal {
  return AbortSignal.timeout(FONTS_WAIT_MS);
}

/**
 * Puts the font files `text` needs into the CSS as data URLs. The gallery's frame has an opaque origin: a font file
 * without CORS headers never loads there, and one with them may load only after the scene has shown its fallback font.
 * A file that cannot be read here keeps its address.
 */
export async function embedFontFiles(css: string, text: string, signal: AbortSignal): Promise<string> {
  const faces = [...new Set(css.match(FONT_FACE_REGEX))].filter((face) => isFaceNeeded(face, text));
  const embedded = new Map(
    await Promise.all(faces.map(async (face): Promise<[string, string]> => [face, await embedFontFile(face, signal)])),
  );

  return css.replace(FONT_FACE_REGEX, (face) => embedded.get(face) ?? face);
}

/** The font stylesheets as CSS with their files embedded, and the addresses of those that could not be read. */
export async function embedFontStylesheets(
  hrefs: string[],
  text: string,
  signal: AbortSignal,
): Promise<{ css: string; failedHrefs: string[] }> {
  const failedHrefs: string[] = [];
  const parts = await Promise.all(
    hrefs.map(async (href) => {
      try {
        const response = await fetchOk(href, signal);

        return await embedFontFiles(toAbsoluteCssUrls(await response.text(), href), text, signal);
      } catch (error) {
        Logger.warn(`${LOG_SCOPE} Failed to read the font stylesheet for the design gallery`, href, error);
        failedHrefs.push(href);
        return "";
      }
    }),
  );

  return { css: parts.filter(Boolean).join("\n"), failedHrefs };
}

async function embedFontFile(face: string, signal: AbortSignal): Promise<string> {
  const [source, url] = FONT_URL_REGEX.exec(face) ?? [];

  if (!source || !url) {
    return face;
  }

  try {
    const response = await fetchOk(url, signal);
    const dataUrl = await toDataUrl(await response.blob());

    return face.replace(source, () => `url("${dataUrl}")`);
  } catch (error) {
    Logger.warn(`${LOG_SCOPE} Failed to read the font file for the design gallery`, url, error);
    return face;
  }
}

async function fetchOk(url: string, signal: AbortSignal): Promise<Response> {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response;
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("The file was not read"));
    reader.readAsDataURL(blob);
  });
}

function isFaceNeeded(face: string, text: string): boolean {
  const ranges = UNICODE_RANGE_REGEX.exec(face)?.[1]
    .split(",")
    .map((range) => RANGE_REGEX.exec(range.trim()))
    .filter((range) => range !== null)
    .map(([, start, end]) => [
      Number.parseInt(start.replaceAll("?", "0"), 16),
      Number.parseInt(end ?? start.replaceAll("?", "f"), 16),
    ]);

  return (
    !ranges?.length ||
    [...text].some((char) => {
      const code = char.codePointAt(0) ?? 0;

      return ranges.some(([start, end]) => code >= start && code <= end);
    })
  );
}
