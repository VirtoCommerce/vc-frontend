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

describe("CompanyAddressCard", () => {
  it("shows the street, the locality, the description and the phone", () => {
    const card = mountCard().findComponent(VcItemCard);

    expect(card.props("title")).toBe("Main st 1, Suite 5");
    expect(card.props("description")).toBe("Austin, Texas, United States, 78701");
    expect(card.props("meta")!.map((item) => item.text)).toEqual(["Back door", "+1 555"]);
  });

  it("takes the locality as the title without a street, and does not repeat it", () => {
    const card = mountCard({ line1: "", line2: undefined }).findComponent(VcItemCard);

    expect(card.props("title")).toBe("Austin, Texas, United States, 78701");
    expect(card.props("description")).toBeUndefined();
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
