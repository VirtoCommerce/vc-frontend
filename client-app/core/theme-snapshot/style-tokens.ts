export type StyleTokenType = "font" | "weight" | "text-transform" | "letter-spacing" | "length" | "width";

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
  vc_product_image_radius: "length",
  vc_image_gallery_radius: "length",
  vc_widget_radius: "length",
  vc_chip_radius: "length",
  vc_select_radius: "length",
  vc_dropdown_menu_radius: "length",
  vc_tooltip_radius: "length",
  vc_button_text_transform: "text-transform",
  vc_frame_max_width: "width",
  vc_frame_padding_x: "length",
  vc_frame_gap: "length",
  vc_frame_header_offset_x: "length",
  vc_frame_footer_offset_x: "length",
};
