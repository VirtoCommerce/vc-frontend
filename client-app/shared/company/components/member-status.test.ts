import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createI18n } from "vue-i18n";
import { VcImage, VcTooltip } from "@/ui-kit/components/atoms";
import { VcPopover } from "@/ui-kit/components/molecules";
import { ContactStatus } from "../types";
import MemberStatus from "./member-status.vue";

const statuses = { active: "Active", blocked: "Blocked", inactive: "Inactive", invited: "Invited" };

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: { en: { pages: { company: { members: { statuses } } } } },
});

enableAutoUnmount(afterEach);

describe("MemberStatus", () => {
  it.each([
    [ContactStatus.Approved, "Active"],
    [ContactStatus.Invited, "Invited"],
    [ContactStatus.Locked, "Blocked"],
    ["Unknown", "Inactive"],
    [undefined, "Inactive"],
  ])("names the icon of the status %s: %s", (status, name) => {
    const wrapper = mount(MemberStatus, {
      props: { status },
      global: { plugins: [i18n], components: { VcImage, VcPopover, VcTooltip } },
    });

    expect(wrapper.get("img").attributes("alt")).toBe(name);
  });
});
