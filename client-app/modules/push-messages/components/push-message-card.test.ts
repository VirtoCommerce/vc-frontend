import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createI18n } from "vue-i18n";
import { VcBadge } from "@/ui-kit/components/atoms";
import { VcActionMenu, VcButton, VcItemCard, VcMenuItem } from "@/ui-kit/components/molecules";
import { POPOVER_HOST_ID } from "@/ui-kit/constants";
import PushMessageCard from "./push-message-card.vue";
import type { PushMessageType } from "../types";

const mocks = vi.hoisted(() => ({ markRead: vi.fn(), markUnread: vi.fn() }));

vi.mock("../api/graphql/mutations/markPushMessageRead", () => ({
  useMarkPushMessageRead: () => ({ mutate: mocks.markRead }),
}));
vi.mock("../api/graphql/mutations/markPushMessageUnread", () => ({
  useMarkPushMessageUnread: () => ({ mutate: mocks.markUnread }),
}));

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: {
    en: {
      common: { labels: { actions_for: "Actions for {name}" } },
      push_messages: { mark_as_read: "Mark as read", mark_as_unread: "Mark as unread", unread: "Unread" },
    },
  },
  datetimeFormats: { en: { long: { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" } } },
  missingWarn: false,
  fallbackWarn: false,
});

let popoverHost: HTMLElement;

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.markRead.mockReset();
  mocks.markUnread.mockReset();
  popoverHost = document.createElement("div");
  popoverHost.id = POPOVER_HOST_ID;
  document.body.appendChild(popoverHost);
});

afterEach(() => popoverHost.remove());

function mountCard(overrides: Partial<PushMessageType> = {}) {
  return mount(PushMessageCard, {
    props: {
      pushMessage: {
        id: "message-1",
        createdDate: new Date("2026-12-01T00:00:00Z"),
        isRead: false,
        shortMessage: 'Order <a href="/orders/1">CO-1</a>\n is <b>shipped</b>',
        ...overrides,
      },
    },
    attachTo: document.body,
    global: {
      plugins: [i18n],
      components: { VcActionMenu, VcBadge, VcButton, VcItemCard, VcMenuItem },
      stubs: { VcIcon: true, VcMarkdownRender: { props: ["src"], template: "<div v-html='src' />" } },
    },
  });
}

async function openMenu(wrapper: ReturnType<typeof mountCard>) {
  await wrapper.findComponent(VcButton).trigger("click");
  await nextTick();
  await nextTick();

  return wrapper.findComponent(VcMenuItem);
}

const menuName = (wrapper: ReturnType<typeof mountCard>) => wrapper.findComponent(VcButton).attributes("aria-label");

describe("PushMessageCard", () => {
  it("shows the message with its links and the date", () => {
    const wrapper = mountCard();

    expect(wrapper.get("a").attributes("href")).toBe("/orders/1");
    expect(wrapper.text()).toContain("12/01/2026");
  });

  it("tells an unread message from a read one in text and in the dot's colour", () => {
    const unread = mountCard();
    const read = mountCard({ isRead: true });

    expect(unread.text()).toContain("Unread");
    expect(unread.findComponent(VcBadge).props("color")).toBe("accent");
    expect(read.text()).not.toContain("Unread");
    expect(read.findComponent(VcBadge).props("color")).toBe("neutral");
  });

  it("names the menu after the text of the message, or its date when there is no text", () => {
    expect(menuName(mountCard())).toBe("Actions for Order CO-1 is shipped");
    expect(menuName(mountCard({ shortMessage: "Order [CO-1](/orders/1) is **shipped**" }))).toBe(
      "Actions for Order CO-1 is shipped",
    );
    expect(menuName(mountCard({ shortMessage: "Order shipped  \nSee<br>details" }))).toBe(
      "Actions for Order shipped See details",
    );
    expect(menuName(mountCard({ shortMessage: "<div>Order<p>shipped</p>See<ul><li>details</li></ul></div>" }))).toBe(
      "Actions for Order shipped See details",
    );
    expect(menuName(mountCard({ shortMessage: "<br>" }))).toBe("Actions for 12/01/2026");
  });

  it("toggles the message by a tap on its text", async () => {
    await mountCard().get("b").trigger("click");
    expect(mocks.markRead).toHaveBeenCalledTimes(1);

    await mountCard({ isRead: true }).get("b").trigger("click");
    expect(mocks.markUnread).toHaveBeenCalledTimes(1);
  });

  it("does not toggle the message by opening its menu", async () => {
    await openMenu(mountCard());

    expect(mocks.markRead).not.toHaveBeenCalled();
  });

  it.each([
    [false, "Mark as read", "mail-open", mocks.markRead, mocks.markUnread],
    [true, "Mark as unread", "mail", mocks.markUnread, mocks.markRead],
  ])("with isRead %s the menu offers %s", async (isRead, label, icon, called, notCalled) => {
    const item = await openMenu(mountCard({ isRead }));

    expect(item.text()).toBe(label);
    expect(item.find("vc-icon-stub").attributes("name")).toBe(icon);

    await item.find("button").trigger("click");

    // Once: the click in the menu is not a tap on the card as well.
    expect(called).toHaveBeenCalledTimes(1);
    expect(called).toHaveBeenCalledWith({ command: { messageId: "message-1" } });
    expect(notCalled).not.toHaveBeenCalled();
  });
});
