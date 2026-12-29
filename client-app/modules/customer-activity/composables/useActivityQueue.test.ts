import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { CAMPAIGN_FIELDS } from "../arrival";
import {
  ANONYMOUS_ID_STORAGE_KEY,
  CAMPAIGN_DETAILS_EVENT,
  COLLECTED_EVENTS,
  FLUSH_DELAY_MS,
  MAX_BATCH_SIZE,
  MAX_KEEPALIVE_BATCH_BYTES,
  MAX_PROPERTIES_LENGTH,
  PAGE_VIEW_EVENT,
  SESSION_START_EVENT,
  SESSION_START_STORAGE_KEY,
} from "../constants";
import { createVisitSession } from "../session";
import { readStored, writeStored } from "../storage";
import { getVisitedPage } from "../visited-page";
import { useActivityQueue } from "./useActivityQueue";
import type { InputPushCustomerActivityEventsType } from "../api/graphql/types";
import type { SessionType, VisitSessionType } from "../session";
import type { MomentType } from "../types";
import type { RouteLocationGeneric } from "vue-router";

const hoisted = vi.hoisted(() => ({ pushMock: vi.fn() }));

const isAuthenticated = ref(true);
const organization = ref<{ id: string } | null>({ id: "org-1" });
const operatorName = ref<string>();

let isGuestCollected = false;

vi.mock("../api/graphql/mutations/pushCustomerActivityEvents", () => ({
  pushCustomerActivityEvents: hoisted.pushMock,
}));

vi.mock("@/core/globals", () => ({
  globals: { storeId: "store-1", userId: "anonymous-1" },
}));

type QueueOptionsType = Parameters<typeof useActivityQueue>[0];

const SESSION: SessionType = {
  id: "session-1",
  lastActiveAt: 0,
  visitor: "",
  start: { path: "/catalog", campaign: { source: "newsletter" } },
  lastCampaign: { source: "newsletter" },
};

function momentOn(path: string, query: MomentType["page"]["query"] = {}): MomentType {
  const identity = isAuthenticated.value
    ? { userId: "user-1", organizationId: organization.value?.id, operatorName: operatorName.value }
    : undefined;

  return { identity, occurredDate: new Date(), page: { path, query } };
}

function createQueue(options: Partial<QueueOptionsType> = {}) {
  return useActivityQueue({
    collectedEvents: COLLECTED_EVENTS,
    isCollecting: () => true,
    readMoment: () => momentOn("/search"),
    visitSession: {
      ...buildVisitSession(),
      // As the session module does: another organization is another session.
      continueSession: ({ identity }) => ({
        session: !identity || identity.organizationId === "org-1" ? SESSION : { ...SESSION, id: "session-2" },
      }),
    },
    ...options,
  });
}

function buildVisitSession(timeoutMs = Infinity): VisitSessionType {
  return createVisitSession({ getTimeoutMs: () => timeoutMs, isGuestCollected: () => isGuestCollected });
}

function sentCommands(): InputPushCustomerActivityEventsType[] {
  return hoisted.pushMock.mock.calls.map((args: unknown[]) => args[0] as InputPushCustomerActivityEventsType);
}

function sentNames(): string[] {
  return sentCommands().flatMap((command) => command.events.map((event) => event.name));
}

function sentProperties(): unknown[] {
  return sentCommands().flatMap((command) => command.events.map((event) => JSON.parse(event.properties ?? "")));
}

/** Its start delivered, by this page or an earlier one. */
function startSessionOf(visitor: "user" | "guest"): void {
  writeStored(SESSION_START_STORAGE_KEY, `session_start:session-1:${visitor}`);
}

function blockStorage(): void {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
}

describe("useActivityQueue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    hoisted.pushMock.mockReset().mockResolvedValue(undefined);
    isGuestCollected = false;
    isAuthenticated.value = true;
    organization.value = { id: "org-1" };
    operatorName.value = undefined;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("with the visitor's session started", () => {
    beforeEach(() => {
      startSessionOf("user");
    });

    it("sends a captured event after the delay, with who acted and where", async () => {
      const { capture } = createQueue();

      capture("search", { search_term: "bolt", items_count: 3 });

      expect(hoisted.pushMock).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      const [command] = sentCommands();
      expect(command).toMatchObject({ storeId: "store-1", sessionId: "session-1", anonymousId: undefined });
      expect(command.events).toHaveLength(1);
      expect(command.events[0]).toMatchObject({ name: "search", userId: "user-1", organizationId: "org-1" });
      expect(command.events[0].id).toBeTruthy();
      expect(JSON.parse(command.events[0].properties ?? "")).toEqual({ search_term: "bolt", items_count: 3 });
      expect(JSON.parse(command.events[0].context ?? "")).toEqual({
        landing_path: "/catalog",
        utm_source: "newsletter",
        path: "/search",
        language: navigator.language,
        screen: `${screen.width}x${screen.height}`,
      });
    });

    it("takes the page path from the caller when the action is reported later", async () => {
      const { capture } = createQueue();
      const viewedAt = new Date("2026-11-24T10:00:00.000Z");

      capture("$pageview", { page_type: "product" }, { ...momentOn("/bolts/carriage-bolt"), occurredDate: viewedAt });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      const [pageView] = sentCommands()[0].events;
      expect(JSON.parse(pageView.context ?? "")).toMatchObject({ path: "/bolts/carriage-bolt" });
      expect(pageView.occurredDate).toBe(viewedAt.toISOString());
    });

    it("sends an event too long for the backend without its item list, and drops one that is still too long", async () => {
      const { capture } = createQueue();
      const items = Array.from({ length: 400 }, (_, i) => ({
        item_id: `SKU-${i}`,
        item_name: "A product with a long name",
      }));

      capture("add_to_cart", { value: 120, items_count: items.length, items });
      capture("search", { search_term: "x".repeat(MAX_PROPERTIES_LENGTH) });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentProperties()).toEqual([{ value: 120, items_count: 400 }]);
    });

    it("puts the events of one burst into one request", async () => {
      const { capture } = createQueue();

      capture("$pageview", { page_type: "product" });
      capture("view_item", { items: [{ item_id: "A" }] });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(hoisted.pushMock).toHaveBeenCalledTimes(1);
      expect(sentNames()).toEqual(["$pageview", "view_item"]);
    });

    it("does not collect an event the platform does not store", async () => {
      const { capture } = createQueue();

      capture("login", { method: "password", success: false });
      capture("view_item_list", { items: [] });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(hoisted.pushMock).not.toHaveBeenCalled();
    });

    it("sends a second after the first event, however many come meanwhile", async () => {
      const { capture } = createQueue();

      for (let i = 0; i < 4; i++) {
        capture("search", { search_term: `term ${i}` });
        await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS / 2);
      }

      expect(sentCommands().map(({ events }) => events.length)).toEqual([2, 2]);
    });

    it("sends of the stored session only how the visit started", async () => {
      const start = { ...SESSION.start, isReopened: true, campaign: { ...SESSION.start.campaign, note: "private" } };
      const session = { ...SESSION, visitor: "user-1|org-1|", start, note: "private" };
      const { capture } = createQueue({
        visitSession: { ...buildVisitSession(), continueSession: () => ({ session }) },
      });

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(Object.keys(JSON.parse(sentCommands()[0].events[0].context ?? "") as object)).toEqual([
        "landing_path",
        "utm_source",
        "path",
        "language",
        "screen",
      ]);
    });

    it("sends an extra event it was told to collect, and still drops a name it was not", async () => {
      const { capture } = createQueue({ collectedEvents: new Set([...COLLECTED_EVENTS, "quote_requested"]) });

      capture("quote_requested", { quote_id: "Q-1" });
      capture("quote_cancelled", { quote_id: "Q-1" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentNames()).toEqual(["quote_requested"]);
      expect(sentProperties()).toEqual([{ quote_id: "Q-1" }]);
    });

    it.each<[string, () => void]>([
      ["signed out", () => (isAuthenticated.value = false)],
      ["took on another organization", () => (organization.value = { id: "org-2" })],
      ["gave way to an operator on their behalf", () => (operatorName.value = "rep")],
    ])("sends nothing of a user who %s before the batch left", async (_case, change) => {
      isGuestCollected = true;
      const { capture } = createQueue();

      capture("search", { search_term: "bolt" });
      change();
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      const searches = sentCommands().flatMap(({ events }) => events.filter(({ name }) => name === "search"));
      expect(searches.map(({ properties }) => properties)).toEqual(['{"search_term":"nut"}']);
    });

    it("drops a failed batch of a user who left before its retry", async () => {
      hoisted.pushMock.mockRejectedValueOnce(new Error("offline"));
      const { capture } = createQueue();

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      operatorName.value = "rep";
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS * 3);

      expect(hoisted.pushMock).toHaveBeenCalledOnce();
    });

    it("sends at once on flush, without keepalive, and has nothing left to send afterwards", async () => {
      const { capture, flush } = createQueue();

      capture("search", { search_term: "bolt" });
      flush();

      expect(hoisted.pushMock).toHaveBeenCalledExactlyOnceWith(expect.anything(), false);

      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS * 3);

      expect(hoisted.pushMock).toHaveBeenCalledTimes(1);
    });

    it("splits a long queue into requests the backend reads whole", async () => {
      const { capture } = createQueue();

      for (let i = 0; i < MAX_BATCH_SIZE + 5; i++) {
        capture("search", { search_term: `term ${i}` });
      }
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentCommands().map((command) => command.events.length)).toEqual([MAX_BATCH_SIZE, 5]);
    });

    it("sends with keepalive only the events of a page being left that the browser accepts in one request", async () => {
      const { capture, flush } = createQueue();
      const longTerm = "x".repeat(12_000);

      for (let i = 0; i < 3; i++) {
        capture("search", { search_term: longTerm });
      }
      flush({ keepalive: true });

      const [[keptAlive, isKeepalive]] = hoisted.pushMock.mock.calls as [
        InputPushCustomerActivityEventsType,
        boolean,
      ][];
      expect(isKeepalive).toBe(true);
      expect(keptAlive.events).toHaveLength(2);
      expect(new TextEncoder().encode(JSON.stringify(keptAlive)).length).toBeLessThan(MAX_KEEPALIVE_BATCH_BYTES);

      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(hoisted.pushMock.mock.calls.map(([command, keepalive]) => [command.events.length, keepalive])).toEqual([
        [2, true],
        [1, false],
      ]);
    });

    it("sends with keepalive what is queued behind an event too big for it, and that one later without", async () => {
      const { capture, flush } = createQueue();
      // Within the properties limit, but over the keepalive budget in UTF-8: three bytes a character.
      const items = Array.from({ length: 70 }, (_, i) => ({ item_id: `SKU-${i}`, item_name: "六角ボルト".repeat(30) }));
      expect(JSON.stringify({ items }).length).toBeLessThanOrEqual(MAX_PROPERTIES_LENGTH);

      capture("add_to_cart", { items });
      capture("search", { search_term: "bolt" });
      capture("$pageview", { page_type: "cart" });
      flush({ keepalive: true });

      expect(hoisted.pushMock.mock.calls.map(([command, keepalive]) => [command.events.length, keepalive])).toEqual([
        [2, true],
      ]);
      expect(sentNames()).toEqual(["search", "$pageview"]);

      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(hoisted.pushMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ events: [expect.objectContaining({ name: "add_to_cart" })] }),
        false,
      );
    });

    it("sends with keepalive no more events than the backend reads, a failed batch waiting for its retry included", async () => {
      hoisted.pushMock.mockRejectedValueOnce(new Error("offline"));
      const { capture, flush } = createQueue();

      for (let i = 0; i < MAX_BATCH_SIZE + 5; i++) {
        capture("search", { search_term: `term ${i}` });
      }
      await vi.advanceTimersByTimeAsync(0);
      flush({ keepalive: true });

      expect(sentCommands().map((command) => command.events.length)).toEqual([MAX_BATCH_SIZE, MAX_BATCH_SIZE]);
      expect(hoisted.pushMock).toHaveBeenLastCalledWith(expect.anything(), true);
    });

    it("counts the bytes of a page being left, not its characters", async () => {
      const { capture, flush } = createQueue();
      // Three bytes a character: two of these are over the budget although their characters are not.
      const longTerm = "語".repeat(MAX_KEEPALIVE_BATCH_BYTES / 5);

      capture("search", { search_term: longTerm });
      capture("search", { search_term: longTerm });
      flush({ keepalive: true });

      expect(sentCommands()[0].events).toHaveLength(1);
    });

    it("offers a failed batch once more under the same event ids, then drops it", async () => {
      hoisted.pushMock.mockRejectedValue(new Error("offline"));
      const { capture } = createQueue();

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS * 5);

      const ids = sentCommands().map((command) => command.events[0].id);
      expect(ids).toHaveLength(2);
      expect(ids[0]).toBe(ids[1]);
    });

    it("sends a failed batch again ahead of what was captured meanwhile, in requests of the allowed size", async () => {
      hoisted.pushMock.mockRejectedValueOnce(new Error("offline"));
      const { capture, flush } = createQueue();

      for (let i = 0; i < MAX_BATCH_SIZE; i++) {
        capture("search", { search_term: `first ${i}` });
      }
      capture("search", { search_term: "later" });
      await vi.advanceTimersByTimeAsync(0);
      flush();
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS * 2);

      const [failed, retried, rest] = sentCommands();
      expect(retried.events.map((event) => event.id)).toEqual(failed.events.map((event) => event.id));
      expect(rest.events.map((event) => JSON.parse(event.properties ?? "") as unknown)).toEqual([
        { search_term: "later" },
      ]);
    });
  });

  describe("gate", () => {
    beforeEach(() => {
      startSessionOf("user");
    });

    it("drops what is captured while the gate is closed instead of sending it once it opens", async () => {
      let isOpen = false;
      const { capture } = createQueue({ isCollecting: () => isOpen });

      capture("$pageview", { page_type: "home" });
      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(hoisted.pushMock).not.toHaveBeenCalled();

      isOpen = true;
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentProperties()).toEqual([{ search_term: "nut" }]);
    });

    it("drops what was queued before the gate closed instead of sending it", async () => {
      let isOpen = true;
      const { capture, flush } = createQueue({ isCollecting: () => isOpen });

      capture("search", { search_term: "bolt" });
      isOpen = false;
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      flush({ keepalive: true });

      expect(hoisted.pushMock).not.toHaveBeenCalled();

      isOpen = true;
      flush();

      expect(hoisted.pushMock).not.toHaveBeenCalled();
    });

    it("drops an event completed while the gate is closed, though it opens before the batch leaves", async () => {
      let isOpen = true;
      const { reserve } = createQueue({ isCollecting: () => isOpen });
      const captureReserved = reserve(PAGE_VIEW_EVENT, momentOn("/nuts"));

      isOpen = false;
      captureReserved?.({ page_type: "product" });
      isOpen = true;
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(captureReserved).toBeDefined();
      expect(hoisted.pushMock).not.toHaveBeenCalled();
    });

    it("drops a failed batch instead of offering it again while the gate is closed", async () => {
      let isOpen = true;
      hoisted.pushMock.mockRejectedValueOnce(new Error("offline"));
      const { capture } = createQueue({ isCollecting: () => isOpen });

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      isOpen = false;
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS * 3);

      expect(hoisted.pushMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("an event left out of those collected", () => {
    function collectAllBut(eventName: string): Partial<QueueOptionsType> {
      const visitSession = buildVisitSession();
      const query = { utm_source: "spring" };

      visitSession.arrive(momentOn("/catalog"));
      visitSession.continueSession(momentOn("/catalog"));
      visitSession.arrive(momentOn("/nuts", query));

      return {
        collectedEvents: new Set([...COLLECTED_EVENTS].filter((name) => name !== eventName)),
        visitSession,
      };
    }

    async function sendOneOfEach(options: Partial<QueueOptionsType>): Promise<string[]> {
      const { capture, reserve, ensureSessionStarted } = createQueue(options);

      ensureSessionStarted();
      reserve(PAGE_VIEW_EVENT, momentOn("/nuts"))?.({ page_type: "product" });
      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      return sentNames();
    }

    it.each([
      ["none", [SESSION_START_EVENT, CAMPAIGN_DETAILS_EVENT, PAGE_VIEW_EVENT, "search"]],
      [SESSION_START_EVENT, [CAMPAIGN_DETAILS_EVENT, PAGE_VIEW_EVENT, "search"]],
      [CAMPAIGN_DETAILS_EVENT, [SESSION_START_EVENT, PAGE_VIEW_EVENT, "search"]],
      [PAGE_VIEW_EVENT, [SESSION_START_EVENT, CAMPAIGN_DETAILS_EVENT, "search"]],
    ])("is not sent, also when the tracker makes it itself: %s", async (eventName, names) => {
      expect(await sendOneOfEach(collectAllBut(eventName))).toEqual(names);
    });

    it("does not keep the session alive when it is to be completed later", () => {
      const continueSession = vi.fn();
      const options = collectAllBut(PAGE_VIEW_EVENT);
      const { reserve } = createQueue({ ...options, visitSession: { ...buildVisitSession(), continueSession } });

      expect(reserve(PAGE_VIEW_EVENT, momentOn("/nuts"))).toBeUndefined();
      expect(continueSession).not.toHaveBeenCalled();
    });
  });

  describe("session start", () => {
    it("starts the visitor's session ahead of the first event it collects, and only once", async () => {
      const { capture, ensureSessionStarted } = createQueue();

      capture("search", { search_term: "bolt" });
      ensureSessionStarted();
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      ensureSessionStarted();
      capture("search", { search_term: "washer" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentNames()).toEqual(["session_start", "search", "search", "search"]);
      expect(sentCommands()[0].events[0]).toMatchObject({
        userId: "user-1",
        organizationId: "org-1",
        properties: "{}",
      });
    });

    it("starts it on its own when asked to, as of the moment and the page of the event that asks", async () => {
      const { capture, ensureSessionStarted } = createQueue();
      const viewedAt = new Date("2026-11-24T10:00:00.000Z");

      ensureSessionStarted();
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      organization.value = { id: "org-2" };
      capture("$pageview", { page_type: "home" }, { ...momentOn("/"), occurredDate: viewedAt });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentNames()).toEqual(["session_start", "session_start", "$pageview"]);
      const [start] = sentCommands()[1].events;
      expect(start).toMatchObject({ organizationId: "org-2", occurredDate: viewedAt.toISOString() });
      expect(JSON.parse(start.context ?? "")).toMatchObject({ path: "/" });
    });

    it("starts it again for each organization the customer acts for, and for a visitor signed out", async () => {
      isGuestCollected = true;
      const { capture } = createQueue();

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      organization.value = { id: "org-2" };
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      isAuthenticated.value = false;
      capture("search", { search_term: "washer" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      const events = sentCommands().flatMap((command) => command.events);
      expect(events.map(({ name, organizationId }) => [name, organizationId])).toEqual([
        ["session_start", "org-1"],
        ["search", "org-1"],
        ["session_start", "org-2"],
        ["search", "org-2"],
        ["session_start", ""],
        ["search", ""],
      ]);
    });

    it("starts no session while the gate is closed, and starts it with the first event after it opens", async () => {
      let isOpen = false;
      const { capture, ensureSessionStarted } = createQueue({ isCollecting: () => isOpen });

      ensureSessionStarted();
      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      isOpen = true;
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentNames()).toEqual(["session_start", "search"]);
    });

    it("starts it again after a session start the gate kept from leaving", async () => {
      let isOpen = true;
      const { capture } = createQueue({ isCollecting: () => isOpen });

      capture("search", { search_term: "bolt" });
      isOpen = false;
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      isOpen = true;
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentNames()).toEqual(["session_start", "search"]);
      expect(sentProperties()).toEqual([{}, { search_term: "nut" }]);
    });

    it("starts it once per identity when storage is not available", async () => {
      blockStorage();
      const { capture } = createQueue();

      for (let i = 0; i < 3; i++) {
        capture("search", { search_term: `term ${i}` });
        await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      }
      organization.value = { id: "org-2" };
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentNames()).toEqual(["session_start", "search", "search", "search", "session_start", "search"]);
    });
  });

  it("keeps an event's context under the backend's 4 KB with the longest referrer, campaign, landing page and path", async () => {
    Object.defineProperty(document, "referrer", {
      value: `https://click.mailer.example/ls/click/${"a".repeat(4000)}`,
      configurable: true,
    });
    const campaign = Object.fromEntries(CAMPAIGN_FIELDS.map((field) => [`utm_${field}`, "u".repeat(500)]));
    const longRoute = { params: {}, matched: [], path: `/${"p".repeat(4000)}`, query: campaign };
    const moment = { ...momentOn(""), page: getVisitedPage(longRoute as unknown as RouteLocationGeneric) };
    const visitSession = buildVisitSession();
    visitSession.arrive(moment);
    const { capture } = createQueue({ visitSession, readMoment: () => moment });

    capture("search", { search_term: "bolt" });
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
    Object.defineProperty(document, "referrer", { value: "", configurable: true });

    const contexts = sentCommands()[0].events.map((event) => event.context ?? "");
    expect(contexts).toHaveLength(2);
    contexts.forEach((context) => {
      expect(JSON.parse(context)).toHaveProperty("referrer");
      expect(context.length).toBeLessThanOrEqual(4 * 1024);
    });
  });

  describe("a visit's end", () => {
    const TIMEOUT_MS = 30 * 60_000;

    let visitedPath = "/catalog";

    function createQueueWithTimeout(options: Partial<QueueOptionsType> = {}) {
      return createQueue({
        visitSession: buildVisitSession(TIMEOUT_MS),
        readMoment: () => momentOn(visitedPath),
        ...options,
      });
    }

    /** The clock alone, as on a computer that slept: what was queued is still waiting to be sent. */
    function sleep(ms: number): void {
      vi.setSystemTime(Date.now() + ms);
    }

    function sentVisits(): { sessionId: string; names: string[]; landings: string[] }[] {
      return sentCommands().map(({ sessionId, events }) => ({
        sessionId: sessionId ?? "",
        names: events.map(({ name }) => name),
        landings: events.map(({ context }) => (JSON.parse(context ?? "") as { landing_path: string }).landing_path),
      }));
    }

    beforeEach(() => {
      visitedPath = "/catalog";
    });

    it("starts the next visit with its own id, start and landing page, and only once", async () => {
      const { capture } = createQueueWithTimeout();

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      sleep(TIMEOUT_MS + 1);
      visitedPath = "/cart";
      capture("update_cart_item", { item_id: "A" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      const [first, second, third] = sentVisits();
      expect(first).toMatchObject({ names: ["session_start", "search"], landings: ["/catalog", "/catalog"] });
      expect(second).toMatchObject({ names: ["session_start", "update_cart_item"], landings: ["/cart", "/cart"] });
      expect(third).toMatchObject({ names: ["search"], landings: ["/cart"] });
      expect(second.sessionId).not.toBe(first.sessionId);
      expect(third.sessionId).toBe(second.sessionId);
    });

    it("starts the next visit on the page its first event names, though the visitor is already on another", async () => {
      const { capture } = createQueueWithTimeout();

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      sleep(TIMEOUT_MS + 1);
      visitedPath = "/sign-in";
      capture("$pageview", { page_type: "product" }, momentOn("/bolts/carriage-bolt", { utm_source: "spring" }));
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      const [start, view] = sentCommands()[1].events;
      const page = { landing_path: "/bolts/carriage-bolt", utm_source: "spring", path: "/bolts/carriage-bolt" };
      expect(JSON.parse(start.context ?? "")).toEqual({
        ...page,
        language: navigator.language,
        screen: `${screen.width}x${screen.height}`,
      });
      expect(JSON.parse(view.context ?? "")).toMatchObject(page);
    });

    it("sends what was queued before it under the id it was captured with, in a request of its own", async () => {
      const { capture, flush } = createQueueWithTimeout();

      capture("search", { search_term: "bolt" });
      sleep(TIMEOUT_MS + 1);
      capture("search", { search_term: "nut" });
      flush({ keepalive: true });

      const [first, second] = sentVisits();
      expect(hoisted.pushMock.mock.calls.map(([, keepalive]) => keepalive)).toEqual([true, true]);
      expect(first.names).toEqual(["session_start", "search"]);
      expect(second.names).toEqual(["session_start", "search"]);
      expect(second.sessionId).not.toBe(first.sessionId);
    });

    it("offers a failed request of the visit before again under that visit's id", async () => {
      hoisted.pushMock.mockRejectedValueOnce(new Error("offline"));
      const { capture } = createQueueWithTimeout();

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      sleep(TIMEOUT_MS + 1);
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      const [failed, retried, next] = sentCommands();
      expect(retried.sessionId).toBe(failed.sessionId);
      expect(retried.events.map(({ id }) => id)).toEqual(failed.events.map(({ id }) => id));
      expect(next.sessionId).not.toBe(failed.sessionId);
    });

    it("still owes the next visit its start when only the start of the visit before has left", async () => {
      let isOpen = true;
      hoisted.pushMock.mockRejectedValueOnce(new Error("offline"));
      const { capture, flush } = createQueueWithTimeout({ isCollecting: () => isOpen });

      // With the session start, a full request: it fails, and its retry leaves no room for the next visit.
      for (let i = 1; i < MAX_BATCH_SIZE; i++) {
        capture("search", { search_term: `term ${i}` });
      }
      await vi.advanceTimersByTimeAsync(0);
      sleep(TIMEOUT_MS + 1);
      capture("search", { search_term: "nut" });
      isOpen = false;
      flush();
      isOpen = true;
      capture("search", { search_term: "washer" });
      flush();

      const [failed, retried, next] = sentVisits();
      expect(retried).toEqual(failed);
      expect(next.sessionId).not.toBe(failed.sessionId);
      expect(next.names).toEqual(["session_start", "search"]);
    });

    it("is not put off by events that are dropped", async () => {
      let isOpen = true;
      const { capture } = createQueueWithTimeout({ isCollecting: () => isOpen });

      capture("search", { search_term: "bolt" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      sleep(TIMEOUT_MS / 2);
      isOpen = false;
      capture("search", { search_term: "gate closed" });
      isOpen = true;
      isAuthenticated.value = false;
      capture("search", { search_term: "signed out" });
      isAuthenticated.value = true;
      capture("view_item_list", { items: [] });
      capture("search", { search_term: "x".repeat(MAX_PROPERTIES_LENGTH) });
      sleep(TIMEOUT_MS / 2 + 1);
      capture("search", { search_term: "nut" });
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      const [first, second] = sentVisits();
      expect(second.names).toEqual(["session_start", "search"]);
      expect(second.sessionId).not.toBe(first.sessionId);
    });
  });

  describe("an event the platform records itself", () => {
    it("has the session of the visitor's own events, which is started for it when there is none", async () => {
      const { capture, joinSession } = createQueue();

      expect(joinSession()).toBe("session-1");

      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      capture("search", { search_term: "bolt" });
      expect(joinSession()).toBe("session-1");
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(sentCommands().map(({ sessionId }) => sessionId)).toEqual(["session-1", "session-1"]);
      expect(sentNames()).toEqual(["session_start", "search"]);
    });

    it("has a session also when `session_start` is not collected, and sends none", async () => {
      const { joinSession } = createQueue({ collectedEvents: new Set(["search"]) });

      expect(joinSession()).toBe("session-1");
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

      expect(hoisted.pushMock).not.toHaveBeenCalled();
    });

    it("has none while a gate is closed, and leaves the session alone", () => {
      const continueSession = vi.fn();
      const { joinSession } = createQueue({
        isCollecting: () => false,
        visitSession: { ...buildVisitSession(), continueSession },
      });

      expect(joinSession()).toBeUndefined();
      expect(continueSession).not.toHaveBeenCalled();
    });

    it("has none for a signed-out visitor unless the store collects them", () => {
      isAuthenticated.value = false;
      const { joinSession } = createQueue();

      expect(joinSession()).toBeUndefined();

      isGuestCollected = true;

      expect(joinSession()).toBe("session-1");
    });
  });

  it("drops a signed-out visitor's event unless the store collects them", async () => {
    isAuthenticated.value = false;
    startSessionOf("guest");
    const { capture } = createQueue();

    capture("search", { search_term: "bolt" });
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

    expect(hoisted.pushMock).not.toHaveBeenCalled();
    expect(readStored(ANONYMOUS_ID_STORAGE_KEY)).toBeNull();

    isGuestCollected = true;
    capture("search", { search_term: "nut" });
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

    const [command] = sentCommands();
    expect(command.anonymousId).toBe(readStored(ANONYMOUS_ID_STORAGE_KEY));
    expect(command.anonymousId).toMatch(/^ca_/);
    expect(command.events[0]).toMatchObject({ name: "search", userId: "", organizationId: "" });
  });
});
