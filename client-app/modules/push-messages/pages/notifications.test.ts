import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createI18n } from "vue-i18n";
import { VcActionMenu, VcButton, VcMenuItem } from "@/ui-kit/components/molecules";
import { POPOVER_HOST_ID } from "@/ui-kit/constants";
import PushMessageCard from "../components/push-message-card.vue";
import PushMessage from "../components/push-message.vue";
import Notifications from "./notifications.vue";

const mocks = await vi.hoisted(async () => {
  const { ref } = await import("vue");

  return { isMobile: ref(false), markReadAll: vi.fn(), markUnreadAll: vi.fn() };
});

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: (name: string) => (name === "lg" ? mocks.isMobile : { value: false }) }),
}));

vi.mock("@/core/composables", () => ({ usePageHead: vi.fn() }));

vi.mock("../composables/usePushMessages", async () => {
  const { ref } = await import("vue");

  return {
    usePushMessages: () => ({
      items: ref([{ id: "1" }, { id: "2" }]),
      markReadAll: mocks.markReadAll,
      markUnreadAll: mocks.markUnreadAll,
      totalCount: ref(2),
      unreadCountWithHidden: ref(0),
      loading: ref(false),
      pages: ref(1),
      page: ref(1),
    }),
  };
});

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

let popoverHost: HTMLElement;

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.isMobile.value = false;
  mocks.markReadAll.mockReset();
  mocks.markUnreadAll.mockReset();
  popoverHost = document.createElement("div");
  popoverHost.id = POPOVER_HOST_ID;
  document.body.appendChild(popoverHost);
});

afterEach(() => popoverHost.remove());

function mountPage() {
  return mount(Notifications, {
    attachTo: document.body,
    global: {
      plugins: [i18n],
      components: { VcActionMenu, VcButton, VcMenuItem },
      stubs: {
        VcIcon: true,
        VcTypography: true,
        VcSwitch: true,
        VcWidget: { template: "<section><slot name='default-container' /></section>" },
        PushMessage: true,
        PushMessageCard: true,
      },
    },
  });
}

describe("Notifications page", () => {
  it("lists the messages as rows on desktop and as cards below lg", async () => {
    const wrapper = mountPage();

    expect(wrapper.findAllComponents(PushMessage)).toHaveLength(2);
    expect(wrapper.findAllComponents(PushMessageCard)).toHaveLength(0);

    mocks.isMobile.value = true;
    await nextTick();

    expect(wrapper.findAllComponents(PushMessage)).toHaveLength(0);
    expect(wrapper.findAllComponents(PushMessageCard)).toHaveLength(2);
  });

  it.each([
    [0, mocks.markReadAll],
    [1, mocks.markUnreadAll],
  ])("menu item %i runs its mutation without arguments", async (index, mutation) => {
    const wrapper = mountPage();

    await wrapper.findComponent(VcButton).trigger("click");
    await nextTick();
    await nextTick();
    await wrapper.findAllComponents(VcMenuItem)[index].find("button").trigger("click");

    // The click event must not reach the mutation: it would be sent as its variables.
    expect(mutation).toHaveBeenCalledTimes(1);
    expect(mutation).toHaveBeenCalledWith();
  });
});
