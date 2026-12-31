import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { globSync } from "glob";
import postcss from "postcss";
import selectorParser from "postcss-selector-parser";
import { compileString } from "sass";
import { parse as parseSfc } from "vue/compiler-sfc";

// The kit's BEM classes and `--props-*` variables are what a design, a replaced `vc-<name>.scss` and a fork's CSS
// hold on to, so they are public API. `yarn generate:ui-kit-classes` writes them to CLASSES_FILE, one per line, and
// ui-kit-classes.test.ts fails when the components and the list differ.

export interface IKitComponent {
  /** The component's block, which is also its file name: `vc-button`. */
  block: string;
  /** The `.vue` file's text. */
  vue: string;
  /** `vc-<name>.scss`, compiled; empty for a component without styles. */
  css: string;
  /** The kit's composables and utilities: some of them hand a component its classes (`useSortableList`). */
  shared?: string;
}

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const KIT = path.join(ROOT, "client-app/ui-kit");
const COMPONENTS = path.join(KIT, "components");
export const CLASSES_FILE = path.join(KIT, "public-classes.txt");

// A comment starts after a space, unlike the `/*` of a glob in a string.
const COMMENT = /<!--[\s\S]*?-->|(?<!\S)\/\*[\s\S]*?\*\/|(?<!\S)\/\/.*/g;
/** `${baseClass}--fixed--start`, masked: the block or element comes from a variable. */
const UNNAMED_CLASS = /(?<=[`\s])\*(?:__|--)[\w*-]+/g;
const PROPS_VARIABLE = /--props-[\w-]+/g;

/** The same order on every machine, unlike `localeCompare`. */
function byCode(a: string, b: string): number {
  if (a === b) {
    return 0;
  }

  return a < b ? -1 : 1;
}

/** `vc-x--size--${size}` → `vc-x--size--*`; an expression may hold braces and template literals of its own. */
function maskExpressions(text: string): string {
  let result = "";
  let index = 0;

  while (index < text.length) {
    if (!text.startsWith("${", index)) {
      result += text[index++];
      continue;
    }

    let depth = 1;

    for (index += 2; index < text.length && depth > 0; index++) {
      if (text[index] === "{") {
        depth++;
      } else if (text[index] === "}") {
        depth--;
      }
    }

    result += "*";
  }

  return result.replace(/\*+/g, "*");
}

function withoutComments(text: string): string {
  return text.split(COMMENT).join(" ");
}

/** The markup and scripts that can put a class on the component, `*` standing for each `${…}`. */
function classSource({ vue, shared = "" }: IKitComponent): string {
  const { template, script, scriptSetup } = parseSfc(vue).descriptor;
  const code = [template?.content, script?.content, scriptSetup?.content, shared].join("\n");

  return maskExpressions(withoutComments(code));
}

function styledClasses(css: string): string[] {
  const classes: string[] = [];

  postcss.parse(css).walkRules((rule) => {
    selectorParser((root) =>
      root.walkClasses((node) => {
        classes.push(node.value);
      }),
    ).processSync(rule.selector);
  });

  return classes;
}

/**
 * The component's public names. A class counts when the markup renders it: a rule left behind for a class that is
 * gone from the markup keeps nothing working. The styles only spell out the values behind a `*`.
 */
export function publicNames(component: IKitComponent): string[] {
  const { block, vue, css } = component;
  const source = classSource(component);
  // Not after `/`, `.` or `-`: that is a file name, a selector or another block; and not the prefix of an id. An element
  // or a modifier of another block counts too: a part moved to a file of its own keeps the parent's class.
  const ownClass = new RegExp(
    String.raw`(?<![\w./-]|useComponentId\(")(?:${block}|vc-[a-z\d]+(?:-[a-z\d]+)*(?:__|--)[\w*-]+)(?![\w./-])`,
    "g",
  );
  const rendered = [...source.matchAll(ownClass)].map(([name]) => name);
  const patterns = [...rendered, ...(source.match(UNNAMED_CLASS) ?? [])]
    .filter((name) => name.includes("*"))
    .map((name) => new RegExp("^" + name.replaceAll("*", String.raw`[\w-]+`) + "$"));
  const isOwn = (name: string) => name.startsWith(`${block}__`) || name.startsWith(`${block}--`);
  const values = styledClasses(css).filter((name) => isOwn(name) && patterns.some((pattern) => pattern.test(name)));
  const variables = (withoutComments(vue).match(PROPS_VARIABLE) ?? []).map((name) => `${block} ${name}`);

  return [...new Set([...rendered, ...values, ...variables])].sort(byCode);
}

function compile(file: string): string {
  return compileString(readFileSync(file, "utf-8"), {
    url: pathToFileURL(file),
    importers: [
      {
        findFileUrl: (url) =>
          url.startsWith("@/") ? pathToFileURL(path.join(ROOT, "client-app", url.slice(2))) : null,
      },
    ],
  }).css;
}

export function readKit(): IKitComponent[] {
  const shared = globSync("{composables,utilities}/**/*.ts", {
    cwd: KIT,
    ignore: ["**/*.{test,test-d,stories,d}.ts"],
  })
    .map((file) => readFileSync(path.join(KIT, file), "utf-8"))
    .join("\n");
  const styles = new Set(globSync("**/vc-*.scss", { cwd: COMPONENTS, posix: true }));

  return globSync("**/vc-*.vue", { cwd: COMPONENTS, posix: true }).map((file) => {
    const stylesheet = file.replace(/\.vue$/, ".scss");

    return {
      block: path.posix.basename(file, ".vue"),
      vue: readFileSync(path.join(COMPONENTS, file), "utf-8"),
      css: styles.has(stylesheet) ? compile(path.join(COMPONENTS, stylesheet)) : "",
      shared,
    };
  });
}

export function kitNames(): string[] {
  return [...new Set(readKit().flatMap(publicNames))].sort(byCode);
}

export function compareNames(listed: string[], current: string[]): { removed: string[]; added: string[] } {
  return {
    removed: listed.filter((name) => !current.includes(name)),
    added: current.filter((name) => !listed.includes(name)),
  };
}

// vite-node leaves the script out of process.argv, so a test import is told apart by vitest's flag.
if (!process.env.VITEST) {
  const names = kitNames();

  writeFileSync(CLASSES_FILE, `${names.join("\n")}\n`);
  console.log(`${names.length} names written to ${path.relative(ROOT, CLASSES_FILE)}`);
}
