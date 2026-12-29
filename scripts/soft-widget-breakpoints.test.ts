// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BREAKPOINTS } from "../client-app/ui-kit/constants/tailwind.js";

// Not in vc-widget.test.ts: ui-kit is mirrored to its own repository, which has no designs.
const SOFT_WIDGET = new URL("../client-app/designs/soft/blocks/vc-widget.scss", import.meta.url);

describe("soft VcWidget seamlessBelow", () => {
  it("has a rule for every breakpoint", () => {
    const styles = readFileSync(SOFT_WIDGET, "utf8");
    const list = /@each \$breakpoint in ([^{]+)\{\s*&--seamless-below--/.exec(styles)?.[1] ?? "";

    expect(list.split(",").map((name) => name.trim().replace(/"/g, ""))).toEqual(Object.keys(BREAKPOINTS));
  });
});
