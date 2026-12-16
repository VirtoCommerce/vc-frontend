import { Logger } from "@/core/utilities/logger";
import { COLLECTED_EVENTS, DEBUG_PREFIX, EVENT_NAME_PATTERN, SERVER_EVENT_NAMES } from "./constants";
import type { CaptureType, CollectionGateType, ExtraEventsType } from "./types";
import type { TrackerEventsType } from "@/core/types/analytics";

type HandlerType = (...args: unknown[]) => void | Promise<void>;
type PropertiesMapperType = (...args: unknown[]) => Record<string, unknown> | undefined;

/** The extra events the backend can store; any other is left out with a warning. */
export function acceptExtraEvents(extraEvents: ExtraEventsType = {}): ExtraEventsType {
  return Object.fromEntries(
    Object.entries(extraEvents).filter(([name]) => {
      const refusal = getRefusal(name);

      if (refusal) {
        Logger.warn(DEBUG_PREFIX, `"${name}" is not collected: ${refusal}`);
      }

      return !refusal;
    }),
  );
}

function getRefusal(name: string): string | undefined {
  if (!EVENT_NAME_PATTERN.test(name)) {
    return "the backend accepts no such event name";
  }

  if (COLLECTED_EVENTS.has(name)) {
    return "the module collects it already";
  }

  if (SERVER_EVENT_NAMES.has(name.replace(/^\$/, ""))) {
    return "the platform records it itself";
  }

  return undefined;
}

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

/** Every handler of a bus event runs, the module's own first, so an extra event never takes another's place. */
export function addExtraEvents(
  events: TrackerEventsType,
  extraEvents: ExtraEventsType,
  capture: CaptureType,
): TrackerEventsType {
  const handlers = { ...events } as Record<string, HandlerType | undefined>;

  for (const [name, busEvents] of Object.entries(extraEvents)) {
    const mappers = Object.entries(busEvents) as [string, PropertiesMapperType][];

    for (const [busEvent, toProperties] of mappers) {
      const previous = handlers[busEvent];

      handlers[busEvent] = (...args) => {
        // In `finally`: a handler that throws before this one must not keep this event from being sent.
        try {
          void previous?.(...args);
        } finally {
          capture(name, toProperties(...args));
        }
      };
    }
  }

  return handlers;
}
