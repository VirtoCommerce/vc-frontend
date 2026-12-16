declare global {
  // VcDropdownMenu passes both to VcPopover. A bare floating-ui alias would put @floating-ui/utils and
  // @floating-ui/dom imports into the core-api contract, which plugins do not install.
  type VcDropdownMenuPlacementType = VcPopoverPlacementType;
  type VcDropdownMenuOffsetOptionsType = VcPopoverOffsetOptionsType;
}

export {};
