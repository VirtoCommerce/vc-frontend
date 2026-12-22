import { describe, expect, it, vi } from "vitest";
import { pushCustomerActivityEvents } from "./index";

const hoisted = vi.hoisted(() => ({ mutateMock: vi.fn() }));

vi.mock("@/core/api/graphql/client", () => ({
  graphqlClient: { mutate: hoisted.mutateMock },
}));

const command = { storeId: "store-1", events: [] };

describe("pushCustomerActivityEvents", () => {
  it("sends an ordinary request without keepalive and without an error toast", async () => {
    await pushCustomerActivityEvents(command);

    expect(hoisted.mutateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: { command },
        context: expect.objectContaining({ fetchOptions: { keepalive: false }, suppressErrorNotifications: true }),
      }),
    );
  });

  it("asks for keepalive when told to", async () => {
    await pushCustomerActivityEvents(command, true);

    expect(hoisted.mutateMock).toHaveBeenCalledWith(
      expect.objectContaining({ context: expect.objectContaining({ fetchOptions: { keepalive: true } }) }),
    );
  });
});
