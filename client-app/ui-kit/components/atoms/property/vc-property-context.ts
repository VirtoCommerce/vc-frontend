import type { InjectionKey } from "vue";

/** Provided by a parent that groups properties, such as VcProductProperties: a VcProperty under it is grouped. */
export const vcPropertyGroupedKey: InjectionKey<boolean> = Symbol("vc-property-context");
