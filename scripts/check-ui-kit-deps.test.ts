// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { missingDependencies, packageName } from "./check-ui-kit-deps.js";

let root = "";

function writeKit(files: Record<string, string>): string {
  root = mkdtempSync(path.join(tmpdir(), "kit-deps-"));

  for (const [file, source] of Object.entries(files)) {
    const full = path.join(root, "client-app/ui-kit", file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, source);
  }

  return root;
}

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("packageName", () => {
  it.each([
    ["lodash-es", "lodash-es"],
    ["swiper/vue", "swiper"],
    ["@floating-ui/vue", "@floating-ui/vue"],
    ["@vueuse/core/index", "@vueuse/core"],
  ])("reads %s as %s", (specifier, name) => {
    expect(packageName(specifier)).toBe(name);
  });

  it.each(["./x", "../x", "@/ui-kit/utilities", "node:fs", "fs", "sass:math", "virtual:icons", "#internal"])(
    "skips %s",
    (specifier) => {
      expect(packageName(specifier)).toBeUndefined();
    },
  );
});

describe("missingDependencies", () => {
  it("reports packages the kit's package.json doesn't list, with the app's @types for them", () => {
    writeKit({
      "composables/useSortable.ts": [
        '/// <reference types="node" />',
        "// Not an import: from 'layers'",
        'import Sortable from "sortablejs";',
        'import { debounce } from "lodash-es";',
        'import { useId } from "@/ui-kit/composables";',
        'const lazy = () => import("dompurify");',
        'export * as http from "axios";',
      ].join("\n"),
      "components/vc-x.vue": [
        '<script setup lang="ts">import type { ComponentProps } from "vue-component-type-helpers";</script>',
        '<style lang="scss">',
        '@use "sass:math";',
        '@use "some-styles/base";',
        "</style>",
      ].join("\n"),
      "styles/_a.scss": '@use "./b";',
      "styles/index.scss": '@use "field-size";',
      "styles/_field-size.scss": "",
      "components/slider.layer.css": '@import "nouislider/dist/nouislider.css";',
      "components/vc-x.stories.ts": 'import type { Meta } from "@storybook/vue3-vite";',
    });

    const kit = { dependencies: { "lodash-es": "1", "@types/lodash-es": "1", dompurify: "1" } };
    const app = { devDependencies: { "@types/sortablejs": "1", "@types/lodash-es": "1" } };

    expect(missingDependencies(root, kit, app)).toEqual([
      { name: "nouislider", file: "client-app/ui-kit/components/slider.layer.css" },
      { name: "vue-component-type-helpers", file: "client-app/ui-kit/components/vc-x.vue" },
      { name: "some-styles", file: "client-app/ui-kit/components/vc-x.vue" },
      { name: "sortablejs", file: "client-app/ui-kit/composables/useSortable.ts" },
      { name: "@types/sortablejs", file: "client-app/ui-kit/composables/useSortable.ts" },
      { name: "axios", file: "client-app/ui-kit/composables/useSortable.ts" },
    ]);
  });
});
