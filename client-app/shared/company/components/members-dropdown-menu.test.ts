import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";
import { createI18n } from "vue-i18n";
import { VcActionMenu, VcButton, VcMenuItem } from "@/ui-kit/components/molecules";
import { POPOVER_HOST_ID } from "@/ui-kit/constants";
import { ContactStatus } from "../types";
import MembersDropdownMenu from "./members-dropdown-menu.vue";
import type { ComponentProps } from "vue-component-type-helpers";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

let popoverHost: HTMLElement;

enableAutoUnmount(afterEach);

beforeEach(() => {
  popoverHost = document.createElement("div");
  popoverHost.id = POPOVER_HOST_ID;
  document.body.appendChild(popoverHost);
});

afterEach(() => popoverHost.remove());

function mountMenu(props: ComponentProps<typeof MembersDropdownMenu>) {
  const wrapper = mount(MembersDropdownMenu, {
    props,
    attachTo: document.body,
    global: { plugins: [i18n], components: { VcActionMenu, VcButton, VcMenuItem }, stubs: { VcIcon: true } },
  });
  const trigger = () => wrapper.findComponent(VcButton);

  async function open() {
    await trigger().trigger("click");
    await nextTick();
    await nextTick();
    return wrapper.findAllComponents(VcMenuItem);
  }

  return { wrapper, trigger, open };
}

async function chooseAll(props: ComponentProps<typeof MembersDropdownMenu>) {
  const { wrapper, open } = mountMenu(props);
  const count = (await open()).length;
  await wrapper.findComponent(VcButton).trigger("click");

  for (let index = 0; index < count; index++) {
    await (await open())[index].find("button").trigger("click");
  }

  return wrapper.emitted();
}

const BUSINESS_EVENTS = ["edit", "remove", "lockOrUnlock", "loginOnBehalf", "revokeInvite", "resendInvite"];

describe("MembersDropdownMenu", () => {
  it("shows the cog button, and the ⋮ button when compact", () => {
    expect(mountMenu({ canEditOrganization: true }).trigger().props("icon")).toBe(true);
    expect(mountMenu({ canEditOrganization: true, compact: true }).trigger().props("icon")).toBe("ellipsis-vertical");
  });

  it.each([false, true])("names the button after the record, compact: %s", (compact) => {
    const { trigger } = mountMenu({ canEditOrganization: true, compact, ariaLabel: "Actions for Ann" });

    expect(trigger().attributes("aria-label")).toBe("Actions for Ann");
  });

  it("keeps the default name of the cog button", () => {
    expect(mountMenu({ canEditOrganization: true }).trigger().attributes("aria-label")).toBe("common.labels.actions");
  });

  it.each([
    ["active", ContactStatus.Approved, true, false, { edit: [], lockOrUnlock: [], remove: [] }],
    ["blocked", ContactStatus.Locked, true, false, { edit: [], lockOrUnlock: [true], remove: [] }],
    ["invited", ContactStatus.Invited, true, false, { resendInvite: [], revokeInvite: [] }],
    ["login only", ContactStatus.Approved, false, true, { loginOnBehalf: [] }],
  ])("sends the event of each item: %s", async (_, contactStatus, canEditOrganization, canLoginOnBehalf, expected) => {
    const emitted = await chooseAll({ contactStatus, canEditOrganization, canLoginOnBehalf, compact: true });
    const sent = Object.fromEntries(
      Object.entries(emitted)
        .filter(([name]) => BUSINESS_EVENTS.includes(name))
        .map(([name, calls]) => [name, calls[0]]),
    );

    expect(sent).toEqual(expected);
  });

  it("hides when there is nothing to choose", () => {
    expect(mountMenu({ compact: true }).trigger().exists()).toBe(false);
  });
});
