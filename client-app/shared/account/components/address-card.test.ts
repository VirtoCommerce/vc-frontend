import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { h } from "vue";
import { createI18n } from "vue-i18n";
import { VcChip, VcItemCard } from "@/ui-kit/components/molecules";
import AddressCard from "./address-card.vue";
import type { MemberAddressFieldsFragment } from "@/core/api/graphql/types";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

enableAutoUnmount(afterEach);

const address: MemberAddressFieldsFragment = {
  firstName: "Ann",
  lastName: "Lee",
  name: "Office",
  organization: "Acme",
  line1: "Main st 1",
  line2: "Suite 5",
  city: "Austin",
  regionName: "Texas",
  countryCode: "USA",
  postalCode: "78701",
  phone: "+1 555",
  email: "ann@acme.test",
  isDefault: false,
  isFavorite: false,
};

function mountCard(overrides: Partial<MemberAddressFieldsFragment> = {}) {
  const wrapper = mount(AddressCard, {
    props: { address: { ...address, ...overrides } },
    slots: {
      actions: () => h("button", { "data-test-id": "menu" }),
    },
    global: { plugins: [i18n], components: { VcItemCard, VcChip }, stubs: { VcIcon: true } },
  });
  const card = () => wrapper.findComponent(VcItemCard);

  return {
    wrapper,
    title: () => card().props("title"),
    lines: () => wrapper.findAll('[data-test-id="item-card-context"] span').map((line) => line.text()),
    meta: () =>
      card()
        .props("meta")!
        .filter((item) => item.text)
        .map((item) => item.text),
  };
}

describe("AddressCard", () => {
  it("shows the recipient, the street, the locality and the contacts", () => {
    const { title, lines, meta } = mountCard();

    expect(title()).toBe("Ann Lee");
    expect(lines()).toEqual(["Main st 1, Suite 5", "Austin, Texas, USA, 78701"]);
    expect(meta()).toEqual(["Acme", "ann@acme.test", "+1 555"]);
  });

  it.each([
    ["the address name", { firstName: "", lastName: undefined }, "Office"],
    ["the organization", { firstName: "", lastName: "", name: "" }, "Acme"],
    ["the street", { firstName: "", lastName: "", name: "", organization: "" }, "Main st 1"],
  ])("without a recipient takes %s as the title", (_, overrides, expected) => {
    expect(mountCard(overrides).title()).toBe(expected);
  });

  it.each([
    ["the street is the title", { name: "", organization: "" }, "Main st 1"],
    ["the address name is the street", { name: "Main st 1" }, "Main st 1"],
    ["the address name ends with it", { name: "USA, Texas, Austin, Main st 1" }, "USA, Texas, Austin, Main st 1"],
  ])("shows only the rest of the street when %s", (_, overrides, expected) => {
    const { title, lines } = mountCard({ firstName: "", lastName: "", ...overrides });

    expect(title()).toBe(expected);
    expect(lines()).toEqual(["Suite 5", "Austin, Texas, USA, 78701"]);
  });

  it("keeps a street that only looks like the end of the title", () => {
    const { title, lines } = mountCard({ firstName: "", lastName: "", name: "Office 5", line1: "5" });

    expect(title()).toBe("Office 5");
    expect(lines()[0]).toBe("5, Suite 5");
  });

  it("does not repeat an organization that became the title", () => {
    expect(mountCard({ firstName: "", lastName: "", name: "" }).meta()).toEqual(["ann@acme.test", "+1 555"]);
  });

  it("marks only the default address", () => {
    expect(mountCard().wrapper.findComponent(VcChip).exists()).toBe(false);

    const chip = mountCard({ isDefault: true }).wrapper.findComponent(VcChip);

    expect(chip.text()).toBe("pages.company.info.labels.default");
    expect(chip.props()).toMatchObject({ color: "info", icon: "apply" });
  });

  it("puts the menu in the card's actions", () => {
    const menu = mountCard().wrapper.find('[data-test-id="item-card-actions"] [data-test-id="menu"]');

    expect(menu.exists()).toBe(true);
  });
});
