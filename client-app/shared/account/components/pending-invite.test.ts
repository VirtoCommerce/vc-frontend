import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import PendingInvite from "./pending-invite.vue";

const VcButton = defineComponent({
  name: "VcButton",
  template: "<button type='button'><slot /></button>",
});

enableAutoUnmount(afterEach);

function mountInvite() {
  return mount(PendingInvite, {
    props: { name: "Acme" },
    global: {
      stubs: { VcButton },
      mocks: {
        $t: (key: string, params?: { name: string }) => (params ? `${key}:${params.name}` : key),
      },
    },
  });
}

describe("PendingInvite", () => {
  it("shows the organization name", () => {
    expect(mountInvite().text()).toContain("Acme");
  });

  it.each(["accept", "reject"])("names the %s button after its organization", (action) => {
    const label = `shared.account.pending_invites_widget.${action}_button`;
    const button = mountInvite()
      .findAllComponents(VcButton)
      .find((item) => item.text() === label);

    expect(button?.attributes("aria-label")).toBe(`${label}_label:Acme`);
  });

  it.each([
    ["accept", "reject"],
    ["reject", "accept"],
  ] as const)("emits %s from its own button only", async (event, other) => {
    const invite = mountInvite();

    await invite
      .findAllComponents(VcButton)
      .find((button) => button.text() === `shared.account.pending_invites_widget.${event}_button`)
      ?.trigger("click");

    expect(invite.emitted(event)).toHaveLength(1);
    expect(invite.emitted(other)).toBeUndefined();
  });
});
