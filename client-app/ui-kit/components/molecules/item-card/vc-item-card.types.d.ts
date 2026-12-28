declare global {
  type VcItemCardMetaType = {
    /** `VcIcon` name. */
    icon?: string;
    /** Names the text for screen readers ("Expires"); read before `text`, not shown. */
    hiddenLabel?: string;
    /** An item without text is not shown. */
    text?: string;
  };
}

export {};
