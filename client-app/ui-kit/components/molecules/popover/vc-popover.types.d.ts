import type { AlignedPlacement, FlipOptions, OffsetOptions, ShiftOptions, Side, Strategy } from "@floating-ui/vue";
import type { Ref } from "vue";

declare global {
  // Placement and offset options are written as own unions, not bare aliases: a bare alias keeps
  // floating-ui's type, and vue-tsc prints the prop defaults in the core-api contract with imports
  // from @floating-ui/utils and @floating-ui/dom, which plugins do not install.
  type VcPopoverPlacementType = Side | AlignedPlacement;
  type VcPopoverStrategyType = Strategy;
  type VcPopoverFlipOptionsType = FlipOptions;
  type VcPopoverOffsetOptionsType = number | Exclude<OffsetOptions, number>;
  type VcPopoverShiftOptionsType = ShiftOptions;

  /** Roles VcPopover understands; `dialog` also enables its non-modal dialog keyboard contract. */
  type VcPopoverRoleType = "dialog" | "menu" | "listbox" | "tree" | "grid" | "tooltip";

  type VcPopoverContextType = {
    enableTeleport: Ref<boolean>;
  };
}
