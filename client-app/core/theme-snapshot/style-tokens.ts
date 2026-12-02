export type StyleTokenType = "font" | "weight" | "text-transform" | "letter-spacing" | "length";

/** The shape and typography tokens a theme may set, announced to the server, which checks a value by its type. */
export const STYLE_TOKENS: Readonly<Record<string, StyleTokenType>> = {
  vc_base_font_family: "font",
  vc_heading_font_family: "font",
  vc_heading_font_weight: "weight",
  vc_heading_text_transform: "text-transform",
  vc_heading_letter_spacing: "letter-spacing",
  vc_radius: "length",
  vc_button_radius: "length",
  vc_input_radius: "length",
  vc_product_card_radius: "length",
};
