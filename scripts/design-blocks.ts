import { readFileSync } from "node:fs";
import path from "node:path";
import { globSync } from "glob";
import postcssScss from "postcss-scss";
import { blockOf } from "../client-app/core/utilities/design/rules.js";
import type { Root } from "postcss";

// The blocks a design may style: check-designs reads them, and the build hands them to the preview's theme compiler.

const STYLE_BLOCK = /<style[^>]*>([\s\S]*?)<\/style>/g;

/** Design, preset, dark and print styles restyle blocks; they define none. */
const NOT_BLOCK_SOURCES = [
  "client-app/designs/**",
  "client-app/assets/presets/**",
  "client-app/ui-kit/presets/**",
  "client-app/assets/styles/dark/**",
  "client-app/ui-kit/styles/{dark,print}/**",
  "client-app/assets/styles/_custom.scss",
];

function styleText(file: string): string {
  const text = readFileSync(file, "utf-8");

  return file.endsWith(".vue") ? [...text.matchAll(STYLE_BLOCK)].map((match) => match[1]).join("\n") : text;
}

/** Called for a file that cannot be parsed, which is then skipped; without it the parser's error is thrown. */
type OnParseErrorType = (file: string, error: unknown) => void;

function parseStyles(file: string, css: string, onParseError?: OnParseErrorType): Root | undefined {
  try {
    return postcssScss.parse(css, { from: file });
  } catch (error) {
    if (!onParseError) {
      throw error;
    }

    onParseError(file, error);

    return undefined;
  }
}

/** A selector that only reaches into a block, `.variations-default .vc-line-item`, does not define it. */
export function definedBlocks(sources: { file: string; css: string }[], onParseError?: OnParseErrorType): Set<string> {
  const blocks = new Set<string>();

  for (const { file, css } of sources) {
    parseStyles(file, css, onParseError)?.walkRules((rule) => {
      for (let parent = rule.parent; parent && parent.type !== "root"; parent = parent.parent) {
        if (parent.type === "rule") {
          return;
        }
      }

      for (const selector of rule.selectors) {
        const block = selector.trim().startsWith(".") ? blockOf(selector.trim().slice(1)) : undefined;

        if (block) {
          blocks.add(block);
        }
      }
    });
  }

  return blocks;
}

export function sourceBlocks(sources: string[], onParseError?: OnParseErrorType): Set<string> {
  const blocks = definedBlocks(
    sources.map((file) => ({ file, css: styleText(file) })),
    onParseError,
  );

  // A component is a block named after its file, styled or not (VcLink has no <style>).
  for (const file of sources.filter((source) => source.endsWith(".vue"))) {
    blocks.add(path.basename(file, ".vue"));
  }

  return blocks;
}

/** Every block of the app's components and stylesheets, ui-kit's among them, under `root`. */
export function collectBlocks(
  root: string,
  onParseError?: OnParseErrorType,
): { blocks: Set<string>; kitBlocks: Set<string> } {
  // `posix`: `/` on Windows too, so `isKitSource` matches.
  const sources = globSync("client-app/**/*.{vue,scss}", { cwd: root, posix: true, ignore: NOT_BLOCK_SOURCES });
  const isKitSource = (file: string) => file.startsWith("client-app/ui-kit/");
  const blocksOf = (files: string[]) =>
    sourceBlocks(
      files.map((file) => path.join(root, file)),
      onParseError,
    );
  const kitBlocks = blocksOf(sources.filter(isKitSource));

  return { blocks: new Set([...kitBlocks, ...blocksOf(sources.filter((file) => !isKitSource(file)))]), kitBlocks };
}
