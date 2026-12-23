import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionStarts, getSessionStartId } from "./session-start";
import type { MomentType } from "./types";

const user: MomentType["identity"] = { userId: "user-1", organizationId: "org-1", isOnBehalf: false };
const startId = getSessionStartId("session-1", user);

describe("a session start", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("has the same id whenever it is asked for, and one of its own per session and for its guest", () => {
    expect(getSessionStartId("session-1", user)).toBe(startId);
    expect(getSessionStartId("session-1", undefined)).not.toBe(startId);
    expect(getSessionStartId("session-2", user)).not.toBe(startId);
  });

  it("is sent once by a page, until it is lost", () => {
    const starts = createSessionStarts();
    expect(starts.isSent(startId)).toBe(false);

    starts.markSent(startId);
    expect(starts.isSent(startId)).toBe(true);

    starts.markLost(startId);
    expect(starts.isSent(startId)).toBe(false);
  });

  it("is sent again by the next page unless it was delivered", () => {
    createSessionStarts().markSent(startId);
    expect(createSessionStarts().isSent(startId)).toBe(false);

    createSessionStarts().markDelivered(startId);
    expect(createSessionStarts().isSent(startId)).toBe(true);
  });

  it("is remembered for the page when storage is not available", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    const starts = createSessionStarts();

    starts.markSent(startId);
    starts.markDelivered(startId);

    expect(starts.isSent(startId)).toBe(true);
    expect(starts.isSent(getSessionStartId("session-2", user))).toBe(false);
  });
});
