declare global {
  type VcRecordCardMetaItemType = {
    /** Outline icon name. */
    icon?: string;
    /** Names the value for screen readers (e.g. "Expires"); read before `text`, not shown. */
    label?: string;
    text: string;
  };
}

export {};
