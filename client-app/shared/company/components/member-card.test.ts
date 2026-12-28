import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { h } from "vue";
import { createI18n } from "vue-i18n";
import { VcChip, VcItemCard } from "@/ui-kit/components/molecules";
import { ContactStatus } from "../types";
import MemberCard from "./member-card.vue";
import type { ExtendedContactType } from "../types";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

enableAutoUnmount(afterEach);

const contact = {
  id: "c-1",
  firstName: "ann",
  lastName: "Lee",
  fullName: "Ann Lee",
  status: ContactStatus.Approved,
  extended: { emails: ["ann@acme.test"], roles: [{ name: "Buyer" }, { name: "Manager" }] },
} as ExtendedContactType;

function mountCard(overrides: Partial<ExtendedContactType> = {}, status?: string) {
  return mount(MemberCard, {
    props: { contact: { ...contact, ...overrides }, status },
    slots: {
      actions: ({ title }: { title: string }) => h("button", { "data-test-id": "menu", "aria-label": title }),
    },
    global: { plugins: [i18n], components: { VcItemCard, VcChip }, stubs: { VcIcon: true } },
  });
}

describe("MemberCard", () => {
  it("shows the name, the email and the roles, with the menu in the actions", () => {
    const wrapper = mountCard();
    const card = wrapper.findComponent(VcItemCard);

    expect(card.props("title")).toBe("Ann Lee");
    expect(card.props("description")).toBe("ann@acme.test");
    expect(card.props("meta")!.map((item) => item.text)).toEqual(["Buyer, Manager"]);
    expect(wrapper.get('[data-test-id="item-card-actions"] [data-test-id="menu"]').attributes("aria-label")).toBe(
      "Ann Lee",
    );
  });

  it.each([
    ["the first and last name", {}, "AL"],
    ["the full name without them", { firstName: "", lastName: "", fullName: "bob van Dyk" }, "BD"],
    ["one word", { firstName: "Cher", lastName: "", fullName: "Cher" }, "C"],
    [
      "the names of an invited member, not the invite text",
      { firstName: "Cher", lastName: "", fullName: "Invite sent", statusInOrganization: ContactStatus.Invited },
      "C",
    ],
  ])("takes the initials from %s", (_, overrides, expected) => {
    expect(mountCard(overrides).findComponent(VcItemCard).props("initials")).toBe(expected);
  });

  it("gives no initials to an invited member without a name", () => {
    const card = mountCard({
      firstName: "",
      lastName: "",
      fullName: "Invite sent",
      statusInOrganization: ContactStatus.Invited,
    }).findComponent(VcItemCard);

    expect(card.props("initials")).toBe("");
  });

  it.each([
    [ContactStatus.Approved, "success", "active"],
    [ContactStatus.Invited, "info", "invited"],
    [ContactStatus.Locked, "danger", "blocked"],
    [undefined, "neutral", "inactive"],
  ])("shows the status %s as a text chip", (status, color, label) => {
    const chip = mountCard({}, status).findComponent(VcChip);

    expect(chip.props("color")).toBe(color);
    expect(chip.text()).toBe(`pages.company.members.statuses.${label}`);
  });
});
