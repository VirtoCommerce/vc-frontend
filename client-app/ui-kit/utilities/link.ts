import type { RouteLocationRaw } from "vue-router";

type LinkAttrType = { to: RouteLocationRaw } | { externalLink: string } | object;

export const getLinkAttr = (link?: RouteLocationRaw): LinkAttrType => {
  if (typeof link === "string") {
    if (link.startsWith("/")) {
      return { to: link };
    } else {
      return { externalLink: link };
    }
  }
  return {};
};

/** `rel` for a link that opens in a new tab: the opened page gets no `window.opener` and no referrer. */
export function getLinkRel(target?: string): string | undefined {
  return target === "_blank" ? "noopener noreferrer" : undefined;
}
