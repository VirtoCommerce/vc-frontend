import { within } from "@testing-library/vue";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { VcMenuItem } from "@/ui-kit/components/molecules";
import AccountMenuFooter from "./account-menu-footer.vue";
import type { VueWrapper } from "@vue/test-utils";

enableAutoUnmount(afterEach);

function mountFooter(operatorLabel?: string): VueWrapper {
  return mount(AccountMenuFooter, {
    props: { operatorLabel },
    global: {
      components: { VcMenuItem },
      stubs: { VcIcon: { props: ["name"], template: `<i :data-icon="name" />` } },
      mocks: { $t: (key: string) => key },
    },
  });
}

function footerRow(wrapper: VueWrapper, testId: string) {
  const item = wrapper.findAllComponents(VcMenuItem).find((menuItem) => menuItem.attributes("data-test-id") === testId);

  if (!item) {
    throw new Error(`No footer row ${testId}`);
  }

  return item;
}

// The icon's own wrapper: the row sets its own --vc-icon-color, so a design's colour reaches the icon only from there.
function iconClasses(row: ReturnType<typeof footerRow>, icon: string): string[] {
  return Array.from(row.get(`[data-icon="${icon}"]`).element.parentElement?.classList ?? []);
}

describe("AccountMenuFooter", () => {
  it.each([
    { operatorLabel: undefined, when: "left out" },
    { operatorLabel: "", when: "empty, as the app passes it" },
  ])("shows no row back to the operator when the label is $when", ({ operatorLabel }) => {
    expect(mountFooter(operatorLabel).find('[data-test-id="back-to-operator-row"]').exists()).toBe(false);
  });

  it("offers to go back to the operator during an impersonation", async () => {
    const wrapper = mountFooter("Back to Olga");
    const back = footerRow(wrapper, "back-to-operator-row");

    expect(back.text()).toBe("Back to Olga");
    expect(back.props()).toMatchObject({ color: "secondary", truncate: true });
    expect(back.get("button").attributes("tabindex")).toBe("0");
    expect(iconClasses(back, "arrow-left")).toEqual(["account-menu-footer__icon"]);
    expect(back.get(".account-menu-footer__label").classes()).toEqual(["account-menu-footer__label"]);
    expect(back.get(".account-menu-footer__label").text()).toBe("Back to Olga");

    await back.get("button").trigger("click");

    expect(wrapper.emitted("backToOperator")).toHaveLength(1);
    expect(wrapper.emitted("signOut")).toBeUndefined();
  });

  it("titles the operator label in full, on the label: the row keeps its name and has no description", () => {
    const wrapper = mountFooter("Back to Olga");
    const back = footerRow(wrapper, "back-to-operator-row");
    const row = within(wrapper.element as HTMLElement).getByRole("button", { name: "Back to Olga", description: "" });

    expect(back.get(".account-menu-footer__label").attributes("title")).toBe("Back to Olga");
    expect(row).toBe(back.get("button").element);
  });

  it("signs out from a danger row with the logout icon", async () => {
    const wrapper = mountFooter();
    const signOut = footerRow(wrapper, "sign-out-button");

    expect(signOut.text()).toBe("shared.layout.header.link_logout");
    expect(signOut.props()).toMatchObject({ color: "danger", truncate: true });
    expect(signOut.get("button").attributes("tabindex")).toBe("0");
    expect(iconClasses(signOut, "logout")).toEqual(["account-menu-footer__icon", "account-menu-footer__icon--danger"]);
    expect(signOut.get(".account-menu-footer__label--danger").classes()).toEqual([
      "account-menu-footer__label",
      "account-menu-footer__label--danger",
    ]);
    expect(signOut.get(".account-menu-footer__label--danger").text()).toBe("shared.layout.header.link_logout");

    await signOut.get("button").trigger("click");

    expect(wrapper.emitted("signOut")).toHaveLength(1);
    expect(wrapper.emitted("backToOperator")).toBeUndefined();
  });
});
