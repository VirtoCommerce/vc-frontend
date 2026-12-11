import { Logger } from "@/ui-kit/utilities/logger";
import { createSvgLoaders, loadSanitizedSvg } from "@/ui-kit/utilities/svg-loader";

export interface IEmptyViewMedia {
  /** A drawing file name, shown at lg and xl. */
  drawing?: string;
  /** The VcIcon glyph in the medallion. */
  glyph?: string;
  color: VcEmptyViewColorType;
}

type DrawingConfigType = Required<Omit<IEmptyViewMedia, "drawing">>;

/** Each drawing's own glyph for the medallion at sm and md, and its own colour. */
const DRAWINGS: Record<VcEmptyViewDrawingType, DrawingConfigType> = {
  "access-denied": { glyph: "lock", color: "danger" },
  "account-blocked": { glyph: "lock", color: "danger" },
  addresses: { glyph: "map-pin", color: "primary" },
  "back-in-stock": { glyph: "package-plus", color: "primary" },
  cart: { glyph: "shopping-cart", color: "primary" },
  catalog: { glyph: "layers", color: "primary" },
  compare: { glyph: "scale", color: "primary" },
  coupons: { glyph: "ticket-percent", color: "primary" },
  customers: { glyph: "user-round", color: "primary" },
  "dashboard-hidden": { glyph: "layout-dashboard", color: "primary" },
  documents: { glyph: "file-text", color: "primary" },
  lists: { glyph: "heart", color: "primary" },
  members: { glyph: "users", color: "primary" },
  missions: { glyph: "flag", color: "primary" },
  "not-found": { glyph: "file-question-mark", color: "secondary" },
  "nothing-found": { glyph: "zoom-out", color: "primary" },
  notifications: { glyph: "bell", color: "primary" },
  "order-completed": { glyph: "circle-check", color: "primary" },
  orders: { glyph: "receipt-text", color: "primary" },
  "payment-methods": { glyph: "credit-card", color: "primary" },
  points: { glyph: "coins", color: "primary" },
  "purchase-requests": { glyph: "clipboard-list", color: "primary" },
  quotes: { glyph: "message-square-quote", color: "primary" },
  "registration-completed": { glyph: "circle-check", color: "primary" },
  returns: { glyph: "undo-2", color: "primary" },
  "sales-reps": { glyph: "user-star", color: "primary" },
  "saved-for-later": { glyph: "bookmark", color: "primary" },
  subscriptions: { glyph: "repeat", color: "primary" },
  tasks: { glyph: "calendar-check", color: "primary" },
};

/** What `search` and `error` show; `empty` takes its artwork from `icon`. */
const VARIANTS: Record<Exclude<VcEmptyViewVariantType, "empty">, Required<IEmptyViewMedia>> = {
  search: { drawing: "no-results", glyph: "search-x", color: "secondary" },
  error: { drawing: "error", glyph: "cloud-off", color: "danger" },
};

/** The drawings an `icon` can name. */
export const EMPTY_VIEW_DRAWINGS = Object.keys(DRAWINGS) as VcEmptyViewDrawingType[];

function isDrawing(name: string): name is VcEmptyViewDrawingType {
  return Object.hasOwn(DRAWINGS, name);
}

function isOwnedVariant(variant: string): variant is keyof typeof VARIANTS {
  return Object.hasOwn(VARIANTS, variant);
}

export function isEmptyViewVariant(variant: string): variant is VcEmptyViewVariantType {
  return variant === "empty" || isOwnedVariant(variant);
}

/**
 * The drawing, glyph and colour of a view. `variant` picks the artwork and the default colour; `icon` counts only
 * for `empty` (a drawing name, or any VcIcon glyph); `color` overrides the medallion's colour. An unknown variant
 * shows no artwork, as the released component did.
 */
export function resolveEmptyViewMedia(options: {
  variant: string;
  icon?: string;
  color?: VcEmptyViewColorType;
}): IEmptyViewMedia {
  const { variant, icon, color } = options;
  let media: IEmptyViewMedia = { color: "primary" };

  if (isOwnedVariant(variant)) {
    media = VARIANTS[variant];
  } else if (variant === "empty" && icon) {
    media = isDrawing(icon) ? { drawing: icon, ...DRAWINGS[icon] } : { glyph: icon, color: "primary" };
  }

  return { ...media, color: color ?? media.color };
}

// 512 × 512 masters, each on its own disc. Like the kit icons they ship as hashed static files, fetched on demand.
const drawingUrls = import.meta.glob<string>("../../../images/empty-states/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
});

const loaders = createSvgLoaders(drawingUrls);

/** The sanitized SVG of a drawing, or "" (logged) when there is no such file or it fails to load. */
export function loadEmptyViewDrawing(name?: string): Promise<string> {
  return loadSanitizedSvg(name ? loaders.get(name) : undefined, name, "empty-view drawing");
}

const warned = new Set<string>();

/** Logs a DEV warning once per message. */
export function warnEmptyViewOnce(message: string): void {
  if (!warned.has(message)) {
    warned.add(message);
    Logger.warn(`[VcEmptyView] ${message}`);
  }
}

export function resetEmptyViewWarnings(): void {
  warned.clear();
}
