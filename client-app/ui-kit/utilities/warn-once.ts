import { Logger } from "./logger";

/** A `Logger.warn` that logs each message once. Create one per component instance, for its DEV warnings. */
export function createWarnOnce(): (message: string) => void {
  const warned = new Set<string>();

  return (message) => {
    if (!warned.has(message)) {
      warned.add(message);
      Logger.warn(message);
    }
  };
}
