import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { installThemeSnapshotNavigation, startThemeSnapshot, THEME_SNAPSHOT_REFETCH_TIMEOUT_MS } from "./boot";
import { THEME_SNAPSHOT_GLOBAL } from "./query";
import { useThemeSnapshot } from "./useThemeSnapshot";

const enabled = vi.hoisted(() => ({ value: true }));

vi.mock("./enabled", () => ({ isSiteBuilderEnabled: () => enabled.value }));

const STORE_ID = "B2B-store";

const UNKNOWN_FIELD_RESPONSE = {
  errors: [
    {
      message: "Cannot query field 'themeSnapshot' on type 'Query'.",
      extensions: { code: "FIELDS_ON_CORRECT_TYPE" },
    },
  ],
};

const EXECUTION_ERROR_RESPONSE = { errors: [{ message: "timeout" }], data: null };

function snapshotResponse(
  overrides: { storeId?: string; cultureName?: string; publication?: number; slug?: unknown } = {},
) {
  const cultureName = overrides.cultureName ?? "en-US";
  const publication = overrides.publication ?? 3;

  return {
    data: {
      themeSnapshot: {
        storeId: overrides.storeId ?? STORE_ID,
        cultureName,
        publication,
        content: JSON.stringify({ format: 1, publication, cultureName, templates: {}, brand: {} }),
        menus: [{ name: "main", items: [{ title: "Shoes", url: "/shoes" }] }],
        slug: overrides.slug ?? null,
      },
    },
  };
}

function leaveBootRequest(response: Promise<unknown>, cultureName?: string, permalink?: string): void {
  (window as unknown as Record<string, unknown>)[THEME_SNAPSHOT_GLOBAL] = {
    variables: { domain: "localhost", cultureName, permalink },
    response,
  };
}

async function startRouter() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)", component: {} }] });
  installThemeSnapshotNavigation(router, () => ({ storeId: STORE_ID, cultureName: "en-US" }));
  await router.push("/");
  return router;
}

function flushRequests(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}

function mockFetch(...bodies: unknown[]) {
  const fetchMock = vi.fn();
  bodies.forEach((body) => fetchMock.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(body) }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("startThemeSnapshot", () => {
  beforeEach(() => {
    enabled.value = true;
    useThemeSnapshot().setPublished(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    delete (window as unknown as Record<string, unknown>)[THEME_SNAPSHOT_GLOBAL];
    useThemeSnapshot().setDraft(undefined);
    window.history.replaceState(null, "", "/");
  });

  it("sends nothing without site_builder_enabled", () => {
    enabled.value = false;
    const fetchMock = mockFetch();

    expect(startThemeSnapshot({ domain: "localhost" })).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts the snapshot the inline script requested for the resolved store and language", async () => {
    const fetchMock = mockFetch();
    leaveBootRequest(Promise.resolve(snapshotResponse()));

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useThemeSnapshot().published.value?.publication).toBe(3);
    expect(useThemeSnapshot().theme.value?.menus[0].name).toBe("main");
  });

  it("has the look the designer signed a link to in place once settled, over the published one", async () => {
    window.history.replaceState(null, "", "/designer-preview?themePreview=link");
    let answerPreview!: (response: unknown) => void;
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise((resolve) => (answerPreview = resolve))));
    leaveBootRequest(Promise.resolve(snapshotResponse()));
    const context = { storeId: STORE_ID, cultureName: "en-US" };
    const onSettled = vi.fn();

    const boot = startThemeSnapshot({ domain: "localhost" });
    boot?.prepare(context);
    const settled = boot?.settle(context).then(onSettled);
    await flushRequests();
    expect(useThemeSnapshot().published.value?.publication).toBe(3);
    expect(onSettled).not.toHaveBeenCalled();

    answerPreview({ ok: true, json: () => Promise.resolve({ design: { name: "soft" } }) });
    await settled;

    expect(useThemeSnapshot().theme.value?.design?.name).toBe("soft");
    expect(useThemeSnapshot().published.value?.publication).toBe(3);
  });

  it("waits one limit, not two, when neither the signed link nor the snapshot answers", async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/designer-preview?themePreview=link");
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})));
    leaveBootRequest(new Promise(() => {}));
    const context = { storeId: STORE_ID, cultureName: "en-US" };
    const onSettled = vi.fn();

    const boot = startThemeSnapshot({ domain: "localhost" });
    boot?.prepare(context);
    const settled = boot?.settle(context).then(onSettled);
    await vi.advanceTimersByTimeAsync(THEME_SNAPSHOT_REFETCH_TIMEOUT_MS - 1);
    expect(onSettled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onSettled).toHaveBeenCalledOnce();
    await settled;
  });

  it("keeps what the response says is at the permalink the inline script asked for", async () => {
    mockFetch();
    const slug = {
      objectType: "Pages",
      objectId: "page-1",
      page: { source: "page-builder", permalink: "/spring", settings: '{"layout":"minimal"}' },
    };
    leaveBootRequest(Promise.resolve(snapshotResponse({ slug })), undefined, "spring");

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });

    expect(useThemeSnapshot().published.value?.slug).toEqual({
      permalink: "spring",
      objectType: "Pages",
      objectId: "page-1",
      page: { source: "page-builder", permalink: "/spring", settings: { layout: "minimal" } },
    });
  });

  it.each([
    ["nothing at it", null, undefined],
    ["a page that was not read", { objectType: "Pages", objectId: "page-1", page: null }, { page: undefined }],
    [
      "settings that are not JSON",
      { objectType: "Pages", objectId: "page-1", page: { source: "page-builder", settings: "{" } },
      { page: { source: "page-builder", permalink: undefined, settings: undefined } },
    ],
  ])("reads a response with %s", async (_, slug, expected) => {
    mockFetch();
    leaveBootRequest(Promise.resolve(snapshotResponse({ slug })), undefined, "spring");

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });

    const read = useThemeSnapshot().published.value?.slug;
    expect(read && { page: read.page }).toEqual(expected);
  });

  it("asks for the same permalink when it asks again in the language pageContext resolved", async () => {
    const slug = { objectType: "CatalogProduct", objectId: "product-1" };
    const fetchMock = mockFetch(snapshotResponse({ cultureName: "de-DE", slug }));
    leaveBootRequest(Promise.resolve(snapshotResponse({ cultureName: "en-US" })), undefined, "printers/laser");

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "de-DE" });

    const body = JSON.parse((fetchMock.mock.calls[0][1] as { body: string }).body) as { variables: unknown };
    expect(body.variables).toEqual({ storeId: STORE_ID, cultureName: "de-DE", permalink: "printers/laser" });
    expect(useThemeSnapshot().published.value?.slug).toEqual({ permalink: "printers/laser", ...slug, page: undefined });
  });

  it("keeps no slug when the request asked for no permalink", async () => {
    mockFetch();
    leaveBootRequest(Promise.resolve(snapshotResponse({ slug: { objectType: "Pages", objectId: "page-1" } })));

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });

    expect(useThemeSnapshot().published.value?.slug).toBeUndefined();
  });

  it("sends the request itself when the inline script did not", async () => {
    const fetchMock = mockFetch(snapshotResponse());

    const boot = startThemeSnapshot({ domain: "localhost", cultureName: "en" });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });

    expect(useThemeSnapshot().published.value?.storeId).toBe(STORE_ID);
  });

  it("asks once more in the language pageContext resolved", async () => {
    const fetchMock = mockFetch(snapshotResponse({ cultureName: "de-DE", publication: 4 }));
    leaveBootRequest(Promise.resolve(snapshotResponse({ cultureName: "en-US" })));

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "de-DE" });

    const body = JSON.parse((fetchMock.mock.calls[0][1] as { body: string }).body) as { variables: unknown };
    expect(body.variables).toEqual({ storeId: STORE_ID, cultureName: "de-DE" });
    expect(useThemeSnapshot().published.value?.cultureName).toBe("de-DE");
  });

  it("asks once more when a URL language part was served in another culture of that language", async () => {
    const fetchMock = mockFetch(snapshotResponse({ cultureName: "de-AT", publication: 4 }));
    leaveBootRequest(Promise.resolve(snapshotResponse({ cultureName: "de-DE" })), "de");

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "de-AT" });

    const body = JSON.parse((fetchMock.mock.calls[0][1] as { body: string }).body) as { variables: unknown };
    expect(body.variables).toEqual({ storeId: STORE_ID, cultureName: "de-AT" });
    expect(useThemeSnapshot().published.value?.cultureName).toBe("de-AT");
  });

  it("asks once more as soon as the context is known, and only once", async () => {
    const fetchMock = mockFetch(snapshotResponse({ cultureName: "de-DE", publication: 4 }));
    leaveBootRequest(Promise.resolve(snapshotResponse({ cultureName: "en-US" })));
    const context = { storeId: STORE_ID, cultureName: "de-DE" };

    const boot = startThemeSnapshot({ domain: "localhost" });
    boot?.prepare(context);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    await boot?.settle(context);

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(useThemeSnapshot().published.value?.cultureName).toBe("de-DE");
  });

  it("does not ask again when prepared for the language the boot snapshot is in", async () => {
    const fetchMock = mockFetch();
    leaveBootRequest(Promise.resolve(snapshotResponse({ cultureName: "en-US" })));

    const boot = startThemeSnapshot({ domain: "localhost" });
    boot?.prepare({ storeId: STORE_ID, cultureName: "en-US" });
    await flushRequests();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not ask again when the language it asked for is served in the store default language", async () => {
    const fetchMock = mockFetch();
    leaveBootRequest(Promise.resolve(snapshotResponse({ cultureName: "en-US" })), "fr");

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "fr-FR" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useThemeSnapshot().published.value?.cultureName).toBe("en-US");
  });

  it("renders the built-in templates when the store has no theme", async () => {
    leaveBootRequest(Promise.resolve({ data: { themeSnapshot: null } }));

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });

    expect(useThemeSnapshot().theme.value).toBeUndefined();
    expect(useThemeSnapshot().hasNoTheme.value).toBe(true);
    expect(useThemeSnapshot().hasFailed.value).toBe(false);
  });

  it("waits for a snapshot still in flight", async () => {
    let resolveSnapshot: (value: unknown) => void = () => {};
    leaveBootRequest(new Promise((resolve) => (resolveSnapshot = resolve)));

    const boot = startThemeSnapshot({ domain: "localhost" });
    const settled = boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    await flushRequests();
    resolveSnapshot(snapshotResponse({ publication: 7 }));
    await settled;

    expect(useThemeSnapshot().published.value?.publication).toBe(7);
  });

  it("shows a snapshot that comes after the limit without a navigation", async () => {
    vi.useFakeTimers();
    let resolveLate: (value: unknown) => void = () => {};
    leaveBootRequest(new Promise((resolve) => (resolveLate = resolve)));

    const boot = startThemeSnapshot({ domain: "localhost" });
    const settled = boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    await vi.advanceTimersByTimeAsync(THEME_SNAPSHOT_REFETCH_TIMEOUT_MS);
    await settled;
    expect(useThemeSnapshot().published.value).toBeUndefined();

    resolveLate(snapshotResponse({ publication: 7 }));
    await vi.advanceTimersByTimeAsync(0);
    expect(useThemeSnapshot().published.value?.publication).toBe(7);
  });

  it.each([
    ["the request did not reach the backend", () => Promise.reject(new Error("offline"))],
    ["the query failed while running", () => Promise.resolve(EXECUTION_ERROR_RESPONSE)],
  ])("asks again on the next navigation after a failure where %s", async (_, bootResponse) => {
    leaveBootRequest(bootResponse());
    const fetchMock = mockFetch(snapshotResponse({ publication: 9 }));

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    expect(useThemeSnapshot().hasFailed.value).toBe(true);
    const router = await startRouter();
    expect(fetchMock).not.toHaveBeenCalled();

    await router.push("/a");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    await flushRequests();
    await router.push("/b");

    expect(useThemeSnapshot().published.value?.publication).toBe(9);
  });

  it("does not ask again after a failure while the visitor stays on the page", async () => {
    leaveBootRequest(Promise.reject(new Error("offline")));
    const fetchMock = mockFetch(snapshotResponse());

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    const router = await startRouter();
    router.beforeEach((to) => to.path !== "/blocked");

    await router.push({ path: "/", query: { sort: "price" } });
    await router.push({ path: "/", query: { sort: "price" }, hash: "#reviews" });
    expect(fetchMock).not.toHaveBeenCalled();

    await router.push("/blocked");
    expect(fetchMock).not.toHaveBeenCalled();

    await router.push("/next");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("does not ask again on navigations when the store has no theme", async () => {
    leaveBootRequest(Promise.resolve({ data: { themeSnapshot: null } }));
    const fetchMock = mockFetch();

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    const router = await startRouter();
    await router.push("/a");
    await flushRequests();
    await router.push("/b");
    await flushRequests();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["answers HTTP 400", () => Promise.reject(new Error("HTTP 400"))],
    ["does not know the query", () => Promise.resolve(UNKNOWN_FIELD_RESPONSE)],
  ])("does not ask again on navigations when the backend %s", async (_, bootResponse) => {
    leaveBootRequest(bootResponse());
    const fetchMock = mockFetch();

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    const router = await startRouter();
    await router.push("/a");
    await flushRequests();
    await router.push("/b");
    await flushRequests();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useThemeSnapshot().hasFailed.value).toBe(true);
    expect(useThemeSnapshot().theme.value).toBeUndefined();
  });

  it.each([
    ["answers HTTP 400", { ok: false, status: 400 }],
    ["does not know the query", { ok: true, status: 200, json: () => Promise.resolve(UNKNOWN_FIELD_RESPONSE) }],
  ])("stops asking on navigations once a retry finds the backend %s", async (_, response) => {
    leaveBootRequest(Promise.reject(new Error("offline")));
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchMock);

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    const router = await startRouter();
    await router.push("/a");
    await flushRequests();
    await router.push("/b");
    await flushRequests();
    await router.push("/c");
    await flushRequests();

    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it.each([
    ["a server error", { ok: false, status: 502 }],
    [
      "a GraphQL error with data",
      {
        ok: true,
        status: 200,
        json: () => Promise.resolve({ errors: [{ message: "timeout" }], data: { themeSnapshot: null } }),
      },
    ],
    [
      "a GraphQL error with null data",
      { ok: true, status: 200, json: () => Promise.resolve(EXECUTION_ERROR_RESPONSE) },
    ],
  ])("keeps asking once per navigation after %s", async (_, response) => {
    leaveBootRequest(Promise.reject(new Error("offline")));
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchMock);

    const boot = startThemeSnapshot({ domain: "localhost" });
    await flushRequests();
    await boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    const router = await startRouter();
    await router.push("/a");
    await flushRequests();
    await router.push("/b");
    await flushRequests();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(useThemeSnapshot().hasFailed.value).toBe(true);
  });

  it("does not hold boot longer than the limit when it asks again", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockReturnValue(new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    leaveBootRequest(Promise.resolve(snapshotResponse({ storeId: "other-store" })));

    const boot = startThemeSnapshot({ domain: "localhost" });
    await vi.advanceTimersByTimeAsync(0);
    const settled = boot?.settle({ storeId: STORE_ID, cultureName: "en-US" });
    await vi.advanceTimersByTimeAsync(THEME_SNAPSHOT_REFETCH_TIMEOUT_MS);
    await settled;

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(useThemeSnapshot().published.value).toBeUndefined();
  });
});
