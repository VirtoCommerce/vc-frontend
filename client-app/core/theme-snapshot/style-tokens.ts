export type StyleTokenType =
  "font" | "weight" | "font-style" | "text-transform" | "letter-spacing" | "length" | "size" | "width" | "color";

/** `basic`: what a person would set by hand; `advanced`: a single component or a step of a scale, mostly for agents. */
export type StyleTokenLevelType = "basic" | "advanced";

export interface IStyleToken {
  type: StyleTokenType;
  level: StyleTokenLevelType;
}

const TEXT_STEPS = ["xxs", "xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl", "8xl"];
const RADIUS_STEPS = ["sm", "default", "md", "lg", "xl", "2xl", "3xl"];
const WEIGHT_STEPS = ["thin", "extralight", "light", "normal", "medium", "semibold", "bold", "extrabold", "black"];
const SPACING_STEPS = ["tighter", "tight", "normal", "wide", "wider", "widest"];
const LEADING_STEPS = ["3", "4", "5", "6", "7", "8", "9", "10"];

const COMPONENT_RADII = [
  "alert",
  "badge",
  "calendar",
  "calendar_day",
  "chip",
  "dialog",
  "dropdown_menu",
  "file_picker",
  "file_uploader",
  "image_gallery",
  "item_card",
  "markdown_render",
  "menu_item",
  "pagination_page",
  "popover",
  "product_image",
  "range_calendar",
  "range_calendar_day",
  "select",
  "stat_widget",
  "tab_switch",
  "tab_switch_group",
  "table",
  "textarea",
  "tile_button",
  "tooltip",
  "variant_picker",
  "widget",
];

function describeTokens(
  level: StyleTokenLevelType,
  types: Record<string, StyleTokenType>,
): Record<string, IStyleToken> {
  return Object.fromEntries(Object.entries(types).map(([token, type]) => [token, { type, level }]));
}

const named = (names: string[], type: StyleTokenType) => Object.fromEntries(names.map((name) => [name, type]));

/**
 * The shape and typography tokens a theme may set, announced to the server, which checks a value by its type. A token a
 * component of the storefront sets itself is not one: the theme's value would not reach it.
 */
export const STYLE_TOKENS: Readonly<Record<string, IStyleToken>> = {
  ...describeTokens("basic", {
    vc_base_font_family: "font",
    vc_heading_font_family: "font",
    vc_heading_font_weight: "weight",
    vc_heading_text_transform: "text-transform",
    vc_radius: "length",
    vc_button_radius: "length",
    vc_input_radius: "length",
    vc_product_card_radius: "length",
    vc_button_text_transform: "text-transform",
    vc_frame_max_width: "width",
    vc_frame_padding_x: "length",
    vc_frame_gap: "length",
    vc_frame_bg_color: "color",
  }),
  ...describeTokens("advanced", {
    vc_heading_font_style: "font-style",
    vc_heading_letter_spacing: "letter-spacing",
    vc_typography_font_weight: "weight",
    vc_typography_letter_spacing: "letter-spacing",
    vc_typography_text_transform: "text-transform",
    vc_widget_title_font_weight: "weight",
    vc_widget_title_letter_spacing: "letter-spacing",
    vc_widget_title_text_transform: "text-transform",
    vc_tab_switch_font_weight: "weight",
    vc_tab_switch_checked_font_weight: "weight",
    vc_table_title_font_size: "size",
    vc_frame_header_offset_top: "length",
    vc_frame_header_offset_x: "length",
    vc_frame_header_offset_bottom: "length",
    vc_frame_footer_offset_top: "length",
    vc_frame_footer_offset_x: "length",
    vc_frame_footer_offset_bottom: "length",
    badges_wrapper_radius: "length",
    ...named(
      COMPONENT_RADII.map((component) => `vc_${component}_radius`),
      "length",
    ),
    ...named(
      RADIUS_STEPS.map((step) => `vc_radius_${step}`),
      "length",
    ),
    ...named(
      TEXT_STEPS.map((step) => `vc_font_size_${step}`),
      "size",
    ),
    ...named(
      [...TEXT_STEPS, ...LEADING_STEPS].map((step) => `vc_line_height_${step}`),
      "size",
    ),
    ...named(
      WEIGHT_STEPS.map((step) => `vc_font_weight_${step}`),
      "weight",
    ),
    ...named(
      SPACING_STEPS.map((step) => `vc_letter_spacing_${step}`),
      "letter-spacing",
    ),
  }),
};
