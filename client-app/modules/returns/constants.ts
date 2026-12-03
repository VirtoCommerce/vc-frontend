export const MODULE_ID = "VirtoCommerce.Return";
export const ENABLED_KEY = "Return.ReturnEnabled";
export const ATTACHMENTS_REQUIRED_KEY = "Return.AttachmentsRequired";
export const FILE_UPLOAD_SCOPE = "return-attachments";
export const VIEW_ORGANIZATION_RETURNS_PERMISSION = "xapi:my_organization:return:view";
export const DRAFT_STATUS = "Draft";
export const BUYER_COLUMN_ID = "customerName";

export const RETURN_ACTION = {
  EDIT: "edit",
  SUBMIT: "submit",
  CANCEL: "cancel",
} as const;

export const RETURN_SCOPE = {
  ORGANIZATION: "organization",
  OWN: "own",
} as const;

export const RETURN_STATUSES = [
  "Draft",
  "Requested",
  "New",
  "Processing",
  "PartiallyApproved",
  "Approved",
  "Completed",
  "Rejected",
  "Cancelled",
  "Canceled",
] as const;

export const RETURN_STATUS_COLORS: Record<(typeof RETURN_STATUSES)[number], VcChipColorType> = {
  Draft: "neutral",
  Requested: "info",
  New: "info",
  Processing: "info",
  PartiallyApproved: "warning",
  Approved: "success",
  Completed: "success",
  Rejected: "danger",
  Cancelled: "neutral",
  Canceled: "neutral",
};
