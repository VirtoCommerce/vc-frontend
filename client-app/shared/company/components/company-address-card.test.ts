import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { h } from "vue";
import { createI18n } from "vue-i18n";
import { VcChip, VcItemCard } from "@/ui-kit/components/molecules";
import CompanyAddressCard from "./company-address-card.vue";
import type { MemberAddressType } from "@/core/api/graphql/types";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

enableAutoUnmount(afterEach);

const address: MemberAddressType = {
  line1: "Main st 1",
  line2: "Suite 5",
  city: "Austin",
  regionName: "Texas",
  countryName: "United States",
  postalCode: "78701",
  description: "Back door",
  phone: "+1 555",
  isDefault: false,
  isFavorite: false,
};

function mountCard(overrides: Partial<MemberAddressType> = {}) {
  return mount(CompanyAddressCard, {
    props: { address: { ...address, ...overrides } },
    slots: {
      actions: () => h("button", { "data-test-id": "menu" }),
    },
    global: { plugins: [i18n], components: { VcItemCard, VcChip }, stubs: { VcIcon: true } },
  });
}

const lines = (wrapper: ReturnType<typeof mountCard>) =>
  wrapper.findAll('[data-test-id="item-card-context"] span').map((line) => line.text());

describe("CompanyAddressCard", () => {
  it("shows the city and the region, the street, the country, the description and the phone", () => {
    const wrapper = mountCard();
    const card = wrapper.findComponent(VcItemCard);

    expect(card.props("title")).toBe("Austin, Texas");
    expect(lines(wrapper)).toEqual(["Main st 1, Suite 5", "United States, 78701"]);
    expect(card.props("meta")!.map((item) => item.text)).toEqual(["Back door", "+1 555"]);
  });

  it.each([
    ["street", {}, "Main st 1, Suite 5", ["United States, 78701"]],
    ["country", { line1: "", line2: undefined }, "United States, 78701", []],
  ])("without a city and a region takes the %s as the title, and does not repeat it", (_, overrides, title, rest) => {
    const wrapper = mountCard({ city: "", regionName: "", ...overrides });

    expect(wrapper.getComponent(VcItemCard).props("title")).toBe(title);
    expect(lines(wrapper)).toEqual(rest);
    expect(wrapper.find('[data-test-id="item-card-context"]').exists()).toBe(rest.length > 0);
  });

  it.each([
    ["none", {}, []],
    ["Default", { isDefault: true }, ["pages.company.info.labels.default"]],
    ["Favorite", { isFavorite: true }, ["pages.company.info.labels.favorite"]],
    [
      "both",
      { isDefault: true, isFavorite: true },
      ["pages.company.info.labels.default", "pages.company.info.labels.favorite"],
    ],
  ])("marks the address: %s", (_, overrides, expected) => {
    const chips = mountCard(overrides).findAllComponents(VcChip);

    expect(chips.map((chip) => chip.text())).toEqual(expected);
  });

  it("tells Default from Favorite by the icon", () => {
    const chips = mountCard({ isDefault: true, isFavorite: true }).findAllComponents(VcChip);

    expect(chips.map((chip) => chip.props("icon"))).toEqual(["apply", "whishlist"]);
    expect(chips[0].props("color")).toBe("info");
  });

  it("puts the menu in the card's actions", () => {
    const menu = mountCard().find('[data-test-id="item-card-actions"] [data-test-id="menu"]');

    expect(menu.exists()).toBe(true);
  });
});
