import { Logger } from "@/core/utilities/logger";
import { COLLECTED_EVENTS, DEBUG_PREFIX, EVENT_NAME_PATTERN, SERVER_EVENT_NAMES } from "./constants";
import { MAPPED_EVENT_NAMES } from "./events";
import { lineItemToAnalyticsItem, productToAnalyticsItem } from "./items";
import type { BusEventPropertiesType, CaptureType, ExtraEventsType, InitOptionsType } from "./types";
import type { TrackerEventsType } from "@/core/types/analytics";

type HandlerType = (...args: unknown[]) => void | Promise<void>;
type PropertiesMapperType = (...args: unknown[]) => Record<string, unknown> | undefined;

export function acceptExtraEvents(createExtraEvents: InitOptionsType["extraEvents"]): ExtraEventsType {
  const accepted: ExtraEventsType = {};

  for (const [name, busEvents] of Object.entries(readExtraEvents(createExtraEvents))) {
    const refusal = getRefusal(name);

    if (refusal) {
      Logger.warn(DEBUG_PREFIX, `"${name}" is not collected: ${refusal}`);
    } else {
      accepted[name] = withoutMappedHandlers(name, busEvents);
    }
  }

  return accepted;
}

// A mistake in the options costs the extra events, not the module's own.
function readExtraEvents(createExtraEvents: InitOptionsType["extraEvents"]): ExtraEventsType {
  try {
    return createExtraEvents?.({ lineItemToAnalyticsItem, productToAnalyticsItem }) ?? {};
  } catch (e) {
    Logger.error(DEBUG_PREFIX, "extra events not read", e);
    return {};
  }
}

// The mapping already sends the name on that bus event: a handler of its own would send it twice.
function withoutMappedHandlers(name: string, busEvents: BusEventPropertiesType): BusEventPropertiesType {
  const mappedNames: Record<string, string | undefined> = MAPPED_EVENT_NAMES;

  return Object.fromEntries(
    Object.entries(busEvents).filter(([busEvent]) => {
      const isMapped = mappedNames[busEvent] === name;

      if (isMapped) {
        Logger.warn(DEBUG_PREFIX, `"${name}" on "${busEvent}" is sent by the module already: the handler is ignored`);
      }

      return !isMapped;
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
