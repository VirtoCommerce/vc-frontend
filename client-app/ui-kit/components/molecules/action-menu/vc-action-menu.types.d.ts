declare global {
  type VcActionMenuTriggerPropsType = {
    "aria-haspopup": "menu";
    "aria-expanded": boolean;
    "aria-controls": string | undefined;
  };
}

export {};
