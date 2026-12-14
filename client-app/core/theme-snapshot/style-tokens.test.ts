// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getThemeVariableName } from "@/core/plugins/config.plugin";
import { STYLE_TOKENS } from "./style-tokens";

const README = readFileSync(new URL("../../assets/styles/README.md", import.meta.url), "utf8");

/** A row of the README's token table; `<key>` stands for a step of a scale. */
const DOCUMENTED = [...README.slice(README.indexOf("### Token table")).matchAll(/^\| `(--[\w<>-]+)` \|/gm)].map(
  ([, name]) => new RegExp(`^${name.replaceAll("<key>", "[a-z0-9]+")}$`),
);

describe("STYLE_TOKENS", () => {
  it("announces only tokens the styles read, as the README's token table lists them", () => {
    const unknown = Object.keys(STYLE_TOKENS)
      .map(getThemeVariableName)
      .filter((name) => !DOCUMENTED.some((row) => row.test(name)));

    expect(DOCUMENTED.length).toBeGreaterThan(50);
    expect(unknown).toEqual([]);
  });

  it("keeps the tokens a person would set by hand apart from the rest", () => {
    const basic = Object.keys(STYLE_TOKENS).filter((token) => STYLE_TOKENS[token].level === "basic");

    expect(basic).toEqual([
      "vc_base_font_family",
      "vc_heading_font_family",
      "vc_heading_font_weight",
      "vc_heading_text_transform",
      "vc_radius",
      "vc_button_radius",
      "vc_input_radius",
      "vc_product_card_radius",
      "vc_button_text_transform",
      "vc_frame_max_width",
      "vc_frame_padding_x",
      "vc_frame_gap",
      "vc_frame_bg_color",
    ]);
  });

  it("leaves out the tokens the storefront's own components set, which a theme's value would not reach", () => {
    [
      "vc_product_price_font_size",
      "vc_product_title_font_size",
      "vc_property_font_size",
      "vc_frame_main_min_height",
    ].forEach((token) => expect(STYLE_TOKENS).not.toHaveProperty(token));
  });
});
