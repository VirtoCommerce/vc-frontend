import { within } from "@testing-library/vue";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { useExtensionRegistry } from "@/shared/common/composables/extensionRegistry/useExtensionRegistry";
import { VcScrollbar } from "@/ui-kit/components/atoms";
import { VcMenuItem, VcMenuList } from "@/ui-kit/components/molecules";
import { CONTENT_DEBOUNCE_MS, describeScrollBox } from "@/ui-kit/test-mocks/describe-scroll-box.mock";
import AccountMenuFooter from "./account-menu-footer.vue";
import AccountMenuPanel from "./account-menu-panel.vue";
import type { ExtendedMenuLinkType } from "@/core/types";
import type { AccountMenuSectionType } from "@/shared/account/composables/useAccountMenuSections";
import type { VueWrapper } from "@vue/test-utils";
import ExtensionPoint from "@/shared/common/components/extension-point.vue";

const state = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { sections: ref<AccountMenuSectionType[]>([]) };
});

vi.mock("@/shared/account/composables/useAccountMenuSections", () => ({
  useAccountMenuSections: () => ({ sections: state.sections }),
}));

enableAutoUnmount(afterEach);

const RegisteredRow = defineComponent({
  props: { item: { type: Object, required: true } },
  template: `<span data-test-id="test-registered-row">{{ item.id }}</span>`,
});

function link(id: string): ExtendedMenuLinkType {
  return { id, title: id, route: `/account/${id}`, icon: "icon" };
}

function section(id: string, ...rows: string[]): AccountMenuSectionType {
  return { id, title: `${id} title`, priority: 0, children: rows.map(link) };
}

const page = { render: () => null };

type PropsType = {
  initials?: string;
  name?: string;
  organizationName?: string;
  email?: string;
  operatorLabel?: string;
};

async function mountPanel(props: PropsType = {}, path = "/"): Promise<VueWrapper> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: page }],
  });

  await router.push(path);

  return mount(AccountMenuPanel, {
    props: { initials: "AS", name: "Anne-Marie Smith", ...props },
    attachTo: document.body,
    global: {
      plugins: [router],
      components: { ExtensionPoint, VcMenuItem, VcMenuList, VcScrollbar },
      stubs: { VcIcon: { props: ["name"], template: `<i :data-icon="name" />` } },
      mocks: { $t: (key: string) => key },
    },
  });
}

function heading(group: Element): Element | null {
  return document.getElementById(group.getAttribute("aria-labelledby") ?? "");
}

function columnSections(wrapper: VueWrapper): string[][] {
  const columns = Array.from(wrapper.get('[role="menu"]').element.children);

  return columns.map((column) =>
    Array.from(column.querySelectorAll("fieldset"), (group) => heading(group)?.textContent ?? ""),
  );
}

function row(wrapper: VueWrapper, id: string) {
  return wrapper.get(`a[href="/account/${id}"]`);
}

beforeEach(() => {
  state.sections.value = [
    section("purchasing", "orders", "lists"),
    section("marketing", "coupons"),
    section("corporate", "info"),
    section("user", "profile"),
  ];
});

describe("AccountMenuPanel: head", () => {
  it("links to the dashboard with the name and the organization", async () => {
    const wrapper = await mountPanel({ organizationName: "Acme", email: "anne@example.com" });
    const head = wrapper.get('[data-test-id="dashboard-link"]');

    expect(head.attributes("href")).toBe("/account/dashboard");
    expect(head.get('[data-test-id="customer-name-label"]').text()).toBe("Anne-Marie Smith");
    expect(head.get('[data-test-id="organization-name-label"]').text()).toBe("Acme");
    expect(head.find('[data-test-id="customer-email-label"]').exists()).toBe(false);
  });

  it("shows the email when there is no organization", async () => {
    const wrapper = await mountPanel({ email: "anne@example.com" });

    expect(wrapper.get('[data-test-id="customer-email-label"]').text()).toBe("anne@example.com");
    expect(wrapper.find('[data-test-id="organization-name-label"]').exists()).toBe(false);
  });

  it("titles the name, organization and email in full; the link keeps its name and has no description", async () => {
    const withOrganization = await mountPanel({ organizationName: "Acme", email: "anne@example.com" });
    const withEmail = await mountPanel({ email: "anne@example.com" });
    const head = within(withOrganization.element as HTMLElement).getByRole("link", {
      name: /^Anne-Marie Smith\s*Acme$/,
      description: "",
    });

    expect(withOrganization.get('[data-test-id="customer-name-label"]').attributes("title")).toBe("Anne-Marie Smith");
    expect(withOrganization.get('[data-test-id="organization-name-label"]').attributes("title")).toBe("Acme");
    expect(withEmail.get('[data-test-id="customer-email-label"]').attributes("title")).toBe("anne@example.com");
    expect(head).toBe(withOrganization.get('[data-test-id="dashboard-link"]').element);
  });

  it("shows the initials in the avatar, else the user icon", async () => {
    const avatar = '[data-test-id="dashboard-link"] > [aria-hidden="true"]';

    expect((await mountPanel()).get(avatar).text()).toBe("AS");
    expect((await mountPanel({ initials: "" })).get(avatar).find('[data-icon="user"]').exists()).toBe(true);
  });

  it("asks to close when the head is clicked", async () => {
    const wrapper = await mountPanel();

    await wrapper.get('[data-test-id="dashboard-link"]').trigger("click");

    expect(wrapper.emitted("navigate")).toHaveLength(1);
  });

  it.each([["ctrlKey"], ["metaKey"], ["shiftKey"], ["altKey"]])("stays open on a head click with %s", async (key) => {
    const wrapper = await mountPanel();

    await wrapper.get('[data-test-id="dashboard-link"]').trigger("click", { [key]: true });

    expect(wrapper.emitted("navigate")).toBeUndefined();
  });
});

describe("AccountMenuPanel: columns", () => {
  function shapeSections(shape: number[]): AccountMenuSectionType[] {
    return shape.map((rows, index) => {
      const id = `${String.fromCharCode(97 + index)}${rows}`;

      return { ...section(id, ...Array.from({ length: rows }, (_, rowIndex) => `${id}-${rowIndex}`)), title: id };
    });
  }

  function split(wrapper: VueWrapper): string {
    return columnSections(wrapper)
      .map((titles) => titles.join(" "))
      .join(" | ");
  }

  it.each<[string, number[], string]>([
    ["three equal sections, the left column taller on a tie", [3, 3, 3], "a3 b3 | c3"],
    ["five equal sections, the left column taller on a tie", [3, 3, 3, 3, 3], "a3 b3 c3 | d3 e3"],
    ["six equal sections", [2, 2, 2, 2, 2, 2], "a2 b2 c2 | d2 e2 f2"],
    ["a tall first section", [8, 2, 2, 2], "a8 | b2 c2 d2"],
    ["a tall last section", [2, 2, 2, 8], "a2 b2 c2 | d8"],
    ["a tall middle section", [2, 8, 2, 2], "a2 b8 | c2 d2"],
    ["four short sections and a tall one", [1, 1, 1, 1, 9], "a1 b1 c1 d1 | e9"],
    ["a short and a tall section", [1, 9], "a1 | b9"],
    ["a tall and a short section", [9, 1], "a9 | b1"],
    ["one section", [3], "a3"],
    ["four mixed sections", [1, 2, 3, 4], "a1 b2 c3 | d4"],
    ["seven mixed sections", [2, 5, 1, 3, 1, 4, 2], "a2 b5 c1 | d3 e1 f4 g2"],
    ["seven mixed sections, each heading counted as one row", [2, 1, 1, 1, 1, 1, 6], "a2 b1 c1 d1 e1 | f1 g6"],
    ["a personal account: purchasing, marketing, user", [8, 3, 5], "a8 | b3 c5"],
    ["a corporate account: purchasing, marketing, corporate, user", [8, 3, 3, 4], "a8 b3 | c3 d4"],
  ])("splits %s %j as %s", async (_, shape, expected) => {
    state.sections.value = shapeSections(shape);

    expect(split(await mountPanel())).toBe(expected);
  });
});

describe("AccountMenuPanel: sections", () => {
  it("shows a single column for one section", async () => {
    state.sections.value = [section("user", "profile")];

    const wrapper = await mountPanel();

    expect(wrapper.classes()).toContain("account-menu-panel--single");
    expect(wrapper.findAll(".account-menu-panel__column")).toHaveLength(1);
  });

  it("keeps two columns for two sections", async () => {
    state.sections.value = [section("purchasing", "orders"), section("user", "profile")];

    const wrapper = await mountPanel();

    expect(wrapper.classes()).not.toContain("account-menu-panel--single");
    expect(columnSections(wrapper)).toEqual([["purchasing title"], ["user title"]]);
  });

  it("leaves out a section without rows", async () => {
    state.sections.value = [section("purchasing", "orders"), section("marketing"), section("user", "profile")];

    expect(columnSections(await mountPanel())).toEqual([["purchasing title"], ["user title"]]);
  });

  it("renders no menu when no section has rows", async () => {
    state.sections.value = [section("purchasing"), section("user")];

    const wrapper = await mountPanel();

    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    expect(wrapper.find('[data-test-id="sign-out-button"]').exists()).toBe(true);
  });

  it("is one named menu with a native group per section, named by its heading", async () => {
    const wrapper = await mountPanel();
    const menu = wrapper.get('[role="menu"]');
    const groups = menu.findAll("fieldset");

    expect(menu.attributes("aria-label")).toBe("shared.layout.header.account_menu.sections");
    expect(menu.findAll('[role="menuitem"]')).toHaveLength(5);
    expect(groups).toHaveLength(4);

    for (const group of groups) {
      const label = heading(group.element);

      expect(group.attributes("role")).toBeUndefined();
      expect(label && group.element.contains(label)).toBe(true);
      expect(label?.textContent).toMatch(/ title$/);
    }
  });

  it("is one tab stop, and the arrow keys move across both columns", async () => {
    const wrapper = await mountPanel();
    const rows = wrapper.findAll('[role="menuitem"]');

    expect(rows.map((item) => item.attributes("tabindex"))).toEqual(["0", "-1", "-1", "-1", "-1"]);

    (rows[1].element as HTMLElement).focus();
    await rows[1].trigger("keydown", { key: "ArrowDown" });

    expect(document.activeElement).toBe(row(wrapper, "coupons").element);

    await row(wrapper, "coupons").trigger("keydown", { key: "ArrowDown" });

    expect(document.activeElement).toBe(row(wrapper, "info").element);
  });

  it("asks to close on a plain click on a row", async () => {
    const wrapper = await mountPanel();

    await row(wrapper, "profile").trigger("click");

    expect(wrapper.emitted("navigate")).toHaveLength(1);
  });

  it("asks to close on a click on the row of the current page", async () => {
    const wrapper = await mountPanel({}, "/account/orders");

    expect(row(wrapper, "orders").attributes("aria-current")).toBe("page");

    await row(wrapper, "orders").trigger("click");
    await flushPromises();

    expect(wrapper.emitted("navigate")).toHaveLength(1);
  });

  it.each([["ctrlKey"], ["metaKey"], ["shiftKey"], ["altKey"]])("stays open on a click with %s", async (key) => {
    const wrapper = await mountPanel();

    await row(wrapper, "profile").trigger("click", { [key]: true });

    expect(wrapper.emitted("navigate")).toBeUndefined();
  });

  it.each([[1], [2]])("stays open on a click with the mouse button %s, not the main one", async (button) => {
    const wrapper = await mountPanel();

    await row(wrapper, "profile").trigger("click", { button });

    expect(wrapper.emitted("navigate")).toBeUndefined();
  });

  it("stays open on a click outside the rows", async () => {
    const wrapper = await mountPanel();

    (heading(wrapper.get("fieldset").element) as HTMLElement).click();

    expect(wrapper.emitted("navigate")).toBeUndefined();
  });

  it("keeps apart the rows without an id, so a reorder moves each row with its link", async () => {
    const corporate = (route: string) => ({ title: route, route, icon: "icon" });

    state.sections.value = [{ id: "corporate", priority: 0, children: [corporate("/a"), corporate("/b")] }];

    const wrapper = await mountPanel();
    const rowA = wrapper.get('a[href="/a"]').element;

    state.sections.value = [{ id: "corporate", priority: 0, children: [corporate("/b"), corporate("/a")] }];
    await nextTick();

    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.attributes("href"))).toEqual(["/b", "/a"]);
    expect(wrapper.get('a[href="/a"]').element).toBe(rowA);
  });
});

describe("AccountMenuPanel: registered rows", () => {
  const { getComponent, register, unregister } = useExtensionRegistry();
  const hostRows = { orders: getComponent("accountMenu", "orders"), lists: getComponent("accountMenu", "lists") };

  afterEach(() => {
    unregister("accountMenu", "profile");

    for (const [id, component] of Object.entries(hostRows)) {
      unregister("accountMenu", id);

      if (component) {
        register("accountMenu", id, { component });
      }
    }
  });

  it("renders a row a module registers for the account menu", async () => {
    register("accountMenu", "profile", { component: RegisteredRow });

    const wrapper = await mountPanel();

    expect(wrapper.get('[data-test-id="test-registered-row"]').text()).toBe("profile");
    expect(wrapper.find('a[href="/account/profile"]').exists()).toBe(false);
  });

  it.each([["orders"], ["lists"]])(
    "keeps the plain %s row whatever the registry holds for it, so no page filters show",
    async (id) => {
      unregister("accountMenu", id);
      register("accountMenu", id, { component: RegisteredRow });

      expect(getComponent("accountMenu", id)).toBe(RegisteredRow);

      const wrapper = await mountPanel();
      const points = wrapper
        .findAllComponents(ExtensionPoint)
        .map((point) => (point.props() as { name?: string }).name);

      expect(points).not.toContain(id);
      expect(wrapper.find('[data-test-id="test-registered-row"]').exists()).toBe(false);
      expect(row(wrapper, id).attributes("role")).toBe("menuitem");
    },
  );
});

describe("AccountMenuPanel: scroll region", () => {
  it("scrolls the head, the sections and the footer in one vertical VcScrollbar", async () => {
    const wrapper = await mountPanel();
    const region = wrapper.getComponent(VcScrollbar);

    expect(region.props("vertical")).toBe(true);
    expect(region.props("stableGutter")).toBe(true);
    expect(region.classes()).toContain("account-menu-panel__scroll");
    expect(region.element.contains(wrapper.get('[data-test-id="dashboard-link"]').element)).toBe(true);
    expect(region.element.contains(wrapper.get('[role="menu"]').element)).toBe(true);
    expect(region.element.contains(wrapper.getComponent(AccountMenuFooter).element)).toBe(true);
  });

  function tabStops(wrapper: VueWrapper): (string | null | undefined)[] {
    return Array.from((wrapper.element as HTMLElement).querySelectorAll<HTMLElement>("*"))
      .filter((element) => element.tabIndex >= 0)
      .map(
        (element) => element.getAttribute("href") ?? element.closest("[data-test-id]")?.getAttribute("data-test-id"),
      );
  }

  it("adds no tab stop of its own around the menu", async () => {
    const wrapper = await mountPanel();
    await flushPromises();

    expect(wrapper.getComponent(VcScrollbar).attributes("tabindex")).toBeUndefined();
    expect(tabStops(wrapper)).toEqual(["/account/dashboard", "/account/orders", "sign-out-button"]);
  });

  it("adds no tab stop of its own when the panel overflows without a menu", async () => {
    state.sections.value = [];
    const wrapper = await mountPanel();
    const region = wrapper.getComponent(VcScrollbar).element as HTMLElement;

    // jsdom lays nothing out: the region overflows, and a content change makes it check its tab stop again.
    describeScrollBox(region, { clientHeight: 100, scrollHeight: 300, scrollTop: 0 });
    await wrapper.setProps({ operatorLabel: "Back to Olga" });
    await new Promise((resolve) => setTimeout(resolve, CONTENT_DEBOUNCE_MS + 60));

    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    expect(region.hasAttribute("tabindex")).toBe(false);
    expect(tabStops(wrapper)).toEqual(["/account/dashboard", "back-to-operator-row", "sign-out-button"]);
  });
});

describe("AccountMenuPanel: footer", () => {
  it("places the footer with the operator label and passes its events on", async () => {
    const wrapper = await mountPanel({ operatorLabel: "Back to Olga" });
    const footer = wrapper.getComponent(AccountMenuFooter);

    expect(footer.classes()).toEqual(["account-menu-footer", "account-menu-panel__footer"]);
    expect(footer.props("operatorLabel")).toBe("Back to Olga");

    await footer.get('[data-test-id="back-to-operator-row"] button').trigger("click");

    expect(wrapper.emitted("backToOperator")).toHaveLength(1);
    expect(wrapper.emitted("signOut")).toBeUndefined();

    await footer.get('[data-test-id="sign-out-button"] button').trigger("click");

    expect(wrapper.emitted("signOut")).toHaveLength(1);
    expect(wrapper.emitted("backToOperator")).toHaveLength(1);
    expect(wrapper.emitted("navigate")).toBeUndefined();
  });

  it("shows no row back to the operator when nobody is impersonated", async () => {
    const wrapper = await mountPanel({ operatorLabel: "" });

    expect(wrapper.find('[data-test-id="back-to-operator-row"]').exists()).toBe(false);
  });
});
