import { Logger } from "@/core/utilities/logger";
import { DEBUG_PREFIX } from "./constants";
import type { CollectionGateType } from "./types";

export function createCollectionGate(gates: readonly CollectionGateType[] = []): () => boolean {
  return () =>
    gates.every((gate) => {
      try {
        return gate();
      } catch (e) {
        // Closed: a gate keeps out what must not be recorded, and a broken one must not let it through.
        Logger.error(DEBUG_PREFIX, "collection gate failed", e);
        return false;
      }
    });
}
