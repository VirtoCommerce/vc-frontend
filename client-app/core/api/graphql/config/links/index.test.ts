import { ApolloLink, Observable, execute, gql } from "@apollo/client/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { unhandledErrorEvent } from "@/shared/broadcast";
import { registerOperationHeaders } from "./operation-headers";
import { queuedMutationsController } from "./queued-mutations/queued-mutations";
import { link } from "./index";

const emit = vi.hoisted(() => vi.fn());
const trackException = vi.hoisted(() => vi.fn());
const closeWebSocketSubscription = vi.hoisted(() => vi.fn());

vi.mock("@/shared/broadcast", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/broadcast")>();
  return { ...actual, useBroadcast: () => ({ ...actual.useBroadcast(), emit }) };
});

vi.mock("@/core/plugins/applicationInsights.plugin", () => ({
  getAppInsights: () => ({ trackException }),
}));

vi.mock("./ws", () => ({
  wsLink: new ApolloLink(() => new Observable(() => closeWebSocketSubscription)),
}));

const QUERY = gql`
  query TestQuery {
    test {
      id
    }
  }
`;

const SUBSCRIPTION = gql`
  subscription TestSubscription {
    test {
      id
    }
  }
`;

const QUEUED_MUTATION = gql`
  mutation TestQueuedMutation {
    test {
      id
    }
  }
`;

beforeEach(() => {
  emit.mockClear();
  trackException.mockClear();
  closeWebSocketSubscription.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// `reportTimeoutLink` keeps listening to a request after its caller is gone, so its place in the chain decides what else
// keeps running for that request.
describe("link", () => {
  it("reports the timeout of an abandoned query without an error toast", async () => {
    let rejectFetch!: (reason: Error) => void;
    vi.stubGlobal(
      "fetch",
      () =>
        new Promise<Response>((_resolve, reject) => {
          rejectFetch = reject;
        }),
    );

    const subscription = execute(link, { query: QUERY }).subscribe({});
    await vi.waitFor(() => expect(rejectFetch).toBeDefined());
    subscription.unsubscribe();
    rejectFetch(new DOMException("signal timed out", "TimeoutError"));

    await vi.waitFor(() => expect(trackException).toHaveBeenCalledTimes(1));
    expect(emit).not.toHaveBeenCalledWith(unhandledErrorEvent, expect.anything(), expect.anything());
  });

  it("sends the headers a module adds to an operation with its request", async () => {
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({ data: {} })));
    vi.stubGlobal("fetch", fetchMock);
    registerOperationHeaders(["TestQuery"], () => ({ "X-Test": "added" }));

    execute(link, { query: QUERY }).subscribe({});
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get("X-Test")).toBe("added");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  // Holds the place of `operationHeadersLink` below the queue.
  it("reads the headers a module adds each time the queue lets a mutation go, not when it is called", async () => {
    const answers: (() => void)[] = [];
    const fetchMock = vi.fn<typeof fetch>(
      () => new Promise((resolve) => answers.push(() => resolve(Response.json({ data: {} })))),
    );
    vi.stubGlobal("fetch", fetchMock);
    const sentVisit = (call: number) => new Headers(fetchMock.mock.calls[call][1]?.headers).get("X-Visit");
    let visit: string | undefined = "visit-1";
    registerOperationHeaders(["TestQueuedMutation"], () => (visit ? { "X-Visit": visit } : undefined));
    queuedMutationsController.registerTarget({ name: "TestQueuedMutation" }, { owner: "test" });

    execute(link, { query: QUEUED_MUTATION }).subscribe({});
    visit = "visit-2";
    queuedMutationsController.flushNow("TestQueuedMutation");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    expect(sentVisit(0)).toBe("visit-2");

    // Called while the first request is on its way, so the queue sends the first operation again.
    execute(link, { query: QUEUED_MUTATION }).subscribe({});
    visit = undefined;
    queuedMutationsController.flushNow("TestQueuedMutation");
    answers[0]();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    expect(sentVisit(1)).toBeNull();
    answers[1]();
  });

  it("closes a WebSocket subscription when its caller unsubscribes", () => {
    execute(link, { query: SUBSCRIPTION }).subscribe({}).unsubscribe();

    expect(closeWebSocketSubscription).toHaveBeenCalledTimes(1);
  });
});
