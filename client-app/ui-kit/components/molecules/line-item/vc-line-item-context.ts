import type { InjectionKey, Ref } from "vue";

/** What a VcLineItems tells its rows, the ones written in `#line-items` included. */
export interface ILineItemContext {
  mobileView: Readonly<Ref<VcLineItemsMobileViewType>>;
  readonly: Readonly<Ref<boolean>>;
  /** Shared, so a mistake repeated in every row is reported once. */
  warnOnce: (message: string) => void;
}

export const vcLineItemContextKey: InjectionKey<ILineItemContext> = Symbol("vc-line-item-context");
