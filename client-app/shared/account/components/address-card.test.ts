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
  ])("without a recipient takes %s as the title", (_, overrides, expected) => {
    expect(mountCard(overrides).title()).toBe(expected);
  });

  it.each(["Main st 1", "USA, Texas, Austin, Main st 1"])(
    "keeps the whole street below the address name %s, which may be cut",
    (name) => {
      const { title, lines } = mountCard({ firstName: "", lastName: "", name });

      expect(title()).toBe(name);
      expect(lines()).toEqual(["Main st 1, Suite 5", "Austin, Texas, USA, 78701"]);
    },
  );

  it.each([
    ["the city and the region", {}, "Austin, Texas", ["Main st 1, Suite 5", "USA, 78701"]],
    ["the street without them", { city: "", regionName: "" }, "Main st 1, Suite 5", ["USA, 78701"]],
  ])("without an addressee takes %s as the title, and does not repeat it", (_, overrides, expected, rest) => {
    const { title, lines } = mountCard({ firstName: "", lastName: "", name: "", organization: "", ...overrides });

    expect(title()).toBe(expected);
    expect(lines()).toEqual(rest);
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
