import type { MoneyType } from "@/core/api/graphql/types";
import type { PreparedLineItemType } from "@/core/types";

export type EntityInfoType = {
  id: string;
  objectId: string;
  objectType: string;
  slug: string;
  isActive: boolean;
  language: {
    cultureName: string;
    threeLetterLanguageName: string;
    twoLetterLanguageName: string;
    twoLetterRegionName: string;
    threeLetterRegionName: string;
  };
};

export type ContentItemType = {
  type: "page" | "blog" | "html";
  name: string;
  permalink: string;
  content: string;
};

export type SlugInfoResultType = {
  contentItem?: ContentItemType;
  entityInfo?: EntityInfoType;
};

export type PrintDocumentFieldType = {
  label: string;
  value: string;
};

export type PrintDocumentItemGroupType = {
  id: string;
  /** A heading row above the group's items, such as the vendor or the currency. */
  title?: string;
  items: PreparedLineItemType[];
};

export type PrintDocumentTotalType = {
  id: string;
  label: string;
  value?: MoneyType;
  /** Printed instead of an amount that is not known yet, such as shipping in a cart. */
  text?: string;
  /** Prints the amount with a minus sign, as a discount reads. */
  deducted?: boolean;
  /** The document's total: a heavier line under a rule. */
  grand?: boolean;
};

export type PrintDocumentNoteType = {
  label?: string;
  text: string;
};
