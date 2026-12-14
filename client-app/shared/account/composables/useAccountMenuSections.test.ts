import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAccountMenuSections } from "./useAccountMenuSections";

type LinkType = { id?: string; title?: string };
type MenuItemType = { title: string; priority?: number; children?: LinkType[] };
type SectionType = {
  id: string;
  title: string;
  priority?: number;
  children: LinkType[];
  isVisible?: { value: boolean };
};

const h = vi.hoisted(() => ({
  isCorporateMember: { value: false },
  purchasing: { value: undefined as MenuItemType | undefined },
  marketing: { value: undefined as MenuItemType | undefined },
  user: { value: undefined as MenuItemType | undefined },
  corporate: { value: undefined as MenuItemType | undefined },
  registered: { value: [] as SectionType[] },
}));

vi.mock("@/core/composables/useNavigations", () => ({
  useNavigations: () => ({
    desktopPurchasingMenuItems: h.purchasing,
    desktopMarketingMenuItems: h.marketing,
    desktopUserMenuItems: h.user,
    desktopCorporateMenuItems: h.corporate,
    registeredAccountSections: h.registered,
  }),
}));

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ isCorporateMember: h.isCorporateMember }),
}));

vi.mock("@/core/utilities/menu", () => ({
  getTranslatedMenuLink: (link: unknown) => link,
}));

function sectionIds(): string[] {
  return useAccountMenuSections().sections.value.map((section) => section.id);
}

function userRowIds(): (string | undefined)[] {
  const user = useAccountMenuSections().sections.value.find((section) => section.id === "user");

  return (user?.children ?? []).map((link) => link.id);
}

describe("useAccountMenuSections", () => {
  beforeEach(() => {
    h.isCorporateMember.value = false;
    h.purchasing.value = { title: "Purchasing", priority: 10, children: [{ id: "orders" }] };
    h.marketing.value = { title: "Marketing", priority: 20, children: [{ id: "coupons" }] };
    h.user.value = { title: "User", priority: 40, children: [{ id: "profile" }, { id: "addresses" }] };
    h.corporate.value = { title: "Corporate", priority: 30, children: [{ id: "info" }] };
    h.registered.value = [];
  });

  it("keeps Purchasing and User even without rows", () => {
    h.purchasing.value = { title: "Purchasing", priority: 10 };
    h.marketing.value = undefined;
    h.user.value = { title: "User", priority: 40 };

    expect(sectionIds()).toEqual(["purchasing", "user"]);
  });

  it("shows Marketing only when it has rows", () => {
    expect(sectionIds()).toContain("marketing");

    h.marketing.value = { title: "Marketing", priority: 20, children: [] };

    expect(sectionIds()).not.toContain("marketing");
  });

  it("shows Corporate only to corporate members", () => {
    expect(sectionIds()).toEqual(["purchasing", "marketing", "user"]);

    h.isCorporateMember.value = true;

    expect(sectionIds()).toEqual(["purchasing", "marketing", "corporate", "user"]);
  });

  it("lists Addresses under User for a personal account only", () => {
    expect(userRowIds()).toEqual(["profile", "addresses"]);

    h.isCorporateMember.value = true;

    expect(userRowIds()).toEqual(["profile"]);
  });

  it("leaves out a registered section whose isVisible is false", () => {
    h.registered.value = [{ id: "hub", title: "Hub", priority: 5, children: [], isVisible: { value: false } }];

    expect(sectionIds()).not.toContain("hub");
  });

  it("places a registered section without a priority at 100", () => {
    h.registered.value = [{ id: "hub", title: "Hub", children: [] }];
    h.user.value = { title: "User", priority: 120, children: [] };

    const sections = useAccountMenuSections().sections.value;

    expect(sections.find((section) => section.id === "hub")?.priority).toBe(100);
    expect(sections.map((section) => section.id)).toEqual(["purchasing", "marketing", "hub", "user"]);
  });

  it("puts the built-in sections without a priority at 10, 20, 30 and 40", () => {
    h.isCorporateMember.value = true;
    h.purchasing.value = { title: "Purchasing", children: [] };
    h.marketing.value = { title: "Marketing", children: [{ id: "coupons" }] };
    h.corporate.value = { title: "Corporate", children: [] };
    h.user.value = { title: "User", children: [] };
    h.registered.value = [5, 15, 25, 35, 45].map((priority) => ({
      id: `at-${priority}`,
      title: "",
      priority,
      children: [],
    }));

    expect(sectionIds()).toEqual([
      "at-5",
      "purchasing",
      "at-15",
      "marketing",
      "at-25",
      "corporate",
      "at-35",
      "user",
      "at-45",
    ]);
  });

  it("orders the sections by priority", () => {
    h.purchasing.value = { title: "Purchasing", priority: 50, children: [] };
    h.registered.value = [{ id: "hub", title: "Hub", priority: 1, children: [] }];

    expect(sectionIds()).toEqual(["hub", "marketing", "user", "purchasing"]);
  });
});
