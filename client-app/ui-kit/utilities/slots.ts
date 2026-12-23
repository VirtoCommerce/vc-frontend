import { Comment, Fragment, isVNode, Text } from "vue";
import type { VNodeArrayChildren } from "vue";

function isBlank(value: string | number): boolean {
  return String(value).trim() === "";
}

/**
 * Whether a slot's rendered nodes show anything: comments (a `v-if` that is off) and blank text do not count. Pass
 * the slot's call, `hasSlotContent($slots.footer?.())`, during render; anything but an array of nodes shows nothing.
 */
export function hasSlotContent(nodes: unknown): boolean {
  if (!Array.isArray(nodes)) {
    return false;
  }

  return (nodes as VNodeArrayChildren).some((node) => {
    if (Array.isArray(node)) {
      return hasSlotContent(node);
    }

    if (!isVNode(node)) {
      return (typeof node === "string" || typeof node === "number") && !isBlank(node);
    }

    if (node.type === Comment) {
      return false;
    }

    if (node.type === Fragment) {
      return hasSlotContent(node.children);
    }

    if (node.type === Text) {
      return typeof node.children === "string" && !isBlank(node.children);
    }

    return true;
  });
}
