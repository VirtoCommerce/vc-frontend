// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLASSES_FILE, compareNames, kitNames, publicNames } from "./ui-kit-classes.js";

const VUE = `<template>
  <!-- vc-box__commented -->
  <div :class="['vc-box', \`vc-box--size--\${size}\`, { 'vc-box--open': open }]">
    <span class="vc-box__label vc-icon__glyph" />
    <i :class="partClasses('vc-box__part')" />
  </div>
</template>

<script setup lang="ts">
import "./vc-box.types";

const id = useComponentId("vc-box");
const icons = import.meta.glob("../icons/*.svg");

const partClasses = (base: string) => \`\${base}--fixed--start\`;
/* a comment after the glob */
</script>

<style lang="scss">
.vc-box {
  /* --props-height: gone */
  --props-width: v-bind(props.width);
}
</style>
`;
const CSS = `
.vc-box--size--sm, .vc-box--size--md .vc-box__label {}
.vc-box__part--fixed--start {}
.vc-box__gone {}
.vc-other--size--sm {}
`;

describe("publicNames", () => {
  const names = publicNames({ block: "vc-box", vue: VUE, css: CSS });

  it("lists the rendered classes, the styled values of a dynamic one and the props variables", () => {
    expect(names).toEqual([
      "vc-box",
      "vc-box --props-width",
      "vc-box--open",
      "vc-box--size--*",
      "vc-box--size--md",
      "vc-box--size--sm",
      "vc-box__label",
      "vc-box__part",
      "vc-box__part--fixed--start",
      "vc-icon__glyph",
    ]);
  });

  it("drops a root class renamed in the markup even when the script passes it to useComponentId", () => {
    const renamed = publicNames({ block: "vc-box", vue: VUE.replace("'vc-box',", "'vc-case',"), css: CSS });

    expect(compareNames(names, renamed).removed).toEqual(["vc-box"]);
  });

  it("drops an element renamed in the markup even when its old rule stays in the styles", () => {
    const renamed = publicNames({
      block: "vc-box",
      vue: VUE.replace("vc-box__label", "vc-box__title"),
      css: CSS,
    });

    expect(compareNames(names, renamed)).toEqual({ removed: ["vc-box__label"], added: ["vc-box__title"] });
  });

  it("lists classes a kit composable hands to the component", () => {
    const shared = `const classes = ["vc-box__item"];`;

    expect(publicNames({ block: "vc-box", vue: VUE, css: CSS, shared })).toContain("vc-box__item");
  });
});

describe("client-app/ui-kit/public-classes.txt", () => {
  const listed = readFileSync(CLASSES_FILE, "utf-8").split(/\r?\n/).filter(Boolean);
  const { removed, added } = compareNames(listed, kitNames());

  it("lists no name the kit has lost", () => {
    expect(
      removed,
      `ui-kit no longer has: ${removed.join(", ")}.
Designs, forks and Site Builder select these names. Keep the old one next to the new one for a deprecation cycle
(client-app/ui-kit/DEPRECATION.md, "Renaming a BEM Class"). If it has to go now, run \`yarn generate:ui-kit-classes\`
and list it under Breaking changes in the PR.
A name that ends in a prop value also goes when its rule leaves \`vc-<name>.scss\`. If your fork has its own stylesheet
for the component, run \`yarn generate:ui-kit-classes\` and commit the list.`,
    ).toEqual([]);
  });

  it("lists every name the kit has", () => {
    expect(
      added,
      `New public names in ui-kit: ${added.join(", ")}.
Run \`yarn generate:ui-kit-classes\` and commit client-app/ui-kit/public-classes.txt.`,
    ).toEqual([]);
  });
});
