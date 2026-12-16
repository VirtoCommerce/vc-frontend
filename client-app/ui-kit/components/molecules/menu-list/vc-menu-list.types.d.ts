import type { Ref } from "vue";

declare global {
  type VcMenuListRoleType = "listbox" | "menu";

  type VcMenuListItemType = {
    /** The item's focusable element; empty before mount. */
    el: () => HTMLElement | null | undefined;
    active: () => boolean;
    /** Not focusable: disabled, or rendering neither a button nor a link (`clickable` off with no `to` or `externalLink`). */
    disabled: () => boolean;
  };

  type VcMenuListContextType = {
    listRole: Readonly<Ref<VcMenuListRoleType>>;
    /** The role an item takes when it sets none: the first of `VC_MENU_LIST_ITEM_ROLES` for the list's role. */
    itemRole: Readonly<Ref<string>>;
    /** `true` while the item's element is inside the list's root; a teleported item does not join. */
    contains: (item: VcMenuListItemType) => boolean;
    isTabStop: (item: VcMenuListItemType) => boolean;
    onItemFocus: (item: VcMenuListItemType) => void;
    register: (item: VcMenuListItemType) => () => void;
  };
}
