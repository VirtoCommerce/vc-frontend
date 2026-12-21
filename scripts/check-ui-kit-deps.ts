import { existsSync, readFileSync, realpathSync } from "node:fs";
import { isBuiltin } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { globSync } from "glob";
import ts from "typescript";
import { parse as parseSfc } from "vue/compiler-sfc";

// client-app/ui-kit is mirrored into src/ of VirtoCommerce/vc-frontend-ui-kit, but that repository's package.json is
// edited by hand. A package the kit imports and that file doesn't list turns the repository's CI red on the next
// sync, so this check fails the pull request instead.

type PackageJsonType = Partial<Record<"dependencies" | "devDependencies" | "peerDependencies", Record<string, string>>>;

export interface IMissingDependency {
  name: string;
  /** The first kit file that needs it. */
  file: string;
}

const KIT = "client-app/ui-kit";
const KIT_PACKAGE_JSON = "https://raw.githubusercontent.com/VirtoCommerce/vc-frontend-ui-kit/main/package.json";
// Stories are checked by the Storybook setup of the kit's repository, which doesn't exist yet.
const IGNORE = [`${KIT}/**/*.stories.ts`];
const STYLE_IMPORT = /^[ \t]*@(?:use|forward|import)[ \t]+["']([^"']+)["']/gm;
/** Relative paths, the `@/` alias, subpath imports and `node:`, `sass:`, `virtual:` schemes. */
const NOT_A_PACKAGE = /^(?:[./#~]|@\/|[a-z]+:)/i;

/** Sass resolves a bare URL to a file next to the importer first: `@use "swiper"` can be `_swiper.scss`. */
function isLocalStyle(dir: string, specifier: string): boolean {
  const file = path.resolve(dir, specifier);
  const partial = path.join(path.dirname(file), `_${path.basename(file)}`);
  return [
    file,
    `${file}.scss`,
    `${partial}.scss`,
    `${file}.css`,
    path.join(file, "_index.scss"),
    path.join(file, "index.scss"),
  ].some((candidate) => existsSync(candidate));
}

function styleImports(file: string, source: string): string[] {
  return [...source.matchAll(STYLE_IMPORT)]
    .map(([, specifier]) => specifier)
    .filter((specifier) => !isLocalStyle(path.dirname(file), specifier));
}

// Not `/// <reference types>`: its name is a package or an `@types/*` one, whichever TypeScript finds first.
function scriptImports(source: string): string[] {
  // preProcessFile drops `export * as x from "pkg"`, so export declarations come from the syntax tree.
  const reexports = ts
    .createSourceFile("source.ts", source, ts.ScriptTarget.Latest)
    .statements.filter(ts.isExportDeclaration)
    .flatMap(({ moduleSpecifier }) =>
      moduleSpecifier && ts.isStringLiteral(moduleSpecifier) ? [moduleSpecifier.text] : [],
    );

  return [...ts.preProcessFile(source, true, true).importedFiles.map(({ fileName }) => fileName), ...reexports];
}

export function importsOf(file: string, source: string): string[] {
  if (/\.s?css$/.test(file)) {
    return styleImports(file, source);
  }

  if (file.endsWith(".vue")) {
    const { descriptor } = parseSfc(source, { filename: file });
    return [
      ...[descriptor.script, descriptor.scriptSetup].flatMap((block) => (block ? scriptImports(block.content) : [])),
      ...descriptor.styles.flatMap((block) => styleImports(file, block.content)),
    ];
  }

  return scriptImports(source);
}

export function packageName(specifier: string): string | undefined {
  if (NOT_A_PACKAGE.test(specifier) || isBuiltin(specifier)) {
    return undefined;
  }

  const parts = specifier.split("/");
  return parts.slice(0, specifier.startsWith("@") ? 2 : 1).join("/");
}

function names(pkg: PackageJsonType): string[] {
  return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies });
}

/** The package, plus its `@types/*` package when the app installs one: the kit's sources are type-checked too. */
function withAppTypes(name: string, appTypes: Set<string>): string[] {
  const types = `@types/${name.replace(/^@([^/]+)\//, "$1__")}`;
  return appTypes.has(types) ? [name, types] : [name];
}

/** Packages the kit imports that `kitPackage` doesn't list, with the `@types/*` the app installs for them. */
export function missingDependencies(
  root: string,
  kitPackage: PackageJsonType,
  appPackage: PackageJsonType,
): IMissingDependency[] {
  const listed = new Set(names(kitPackage));
  const appTypes = new Set(names(appPackage).filter((name) => name.startsWith("@types/")));
  const missing = new Map<string, string>();
  const files = globSync(`${KIT}/**/*.{ts,mts,js,mjs,vue,scss,css}`, { cwd: root, ignore: IGNORE });

  for (const file of files.sort((a, b) => a.localeCompare(b))) {
    const fullPath = path.join(root, file);
    const packages = importsOf(fullPath, readFileSync(fullPath, "utf-8"))
      .map(packageName)
      .filter((name): name is string => !!name);

    for (const name of packages.flatMap((pkg) => withAppTypes(pkg, appTypes))) {
      if (!listed.has(name) && !missing.has(name)) {
        missing.set(name, file);
      }
    }
  }

  return [...missing].map(([name, file]) => ({ name, file }));
}

async function readKitPackage(): Promise<PackageJsonType> {
  const response = await fetch(KIT_PACKAGE_JSON);

  if (!response.ok) {
    throw new Error(`Could not read ${KIT_PACKAGE_JSON}: HTTP ${response.status}`);
  }

  return (await response.json()) as PackageJsonType;
}

async function main(): Promise<void> {
  const appPackage = JSON.parse(readFileSync("package.json", "utf-8")) as PackageJsonType;
  const missing = missingDependencies(process.cwd(), await readKitPackage(), appPackage);

  if (missing.length) {
    const width = Math.max(...missing.map(({ name }) => name.length));
    console.error(
      `The kit imports packages that the ui-kit repository's package.json doesn't list (${missing.length}):\n`,
    );
    console.error(missing.map(({ name, file }) => `  ${name.padEnd(width)}  ${file}`).join("\n"));
    console.error(
      `\n${KIT} is mirrored into VirtoCommerce/vc-frontend-ui-kit, its package.json is not. Add these packages there,` +
        "\nwith the versions this repository uses, merge that pull request, then re-run this check.",
    );
    // Not `process.exit`: on macOS it cuts stderr written to a pipe.
    process.exitCode = 1;
    return;
  }

  console.log(`ui-kit dependency check passed against ${KIT_PACKAGE_JSON}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  await main();
}
