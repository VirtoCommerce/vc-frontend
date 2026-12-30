import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { nextTick } from "vue";
import { createI18n } from "vue-i18n";
import { XApiPermissions } from "@/core/enums";
import { useExtensionRegistry } from "@/shared/common/composables/extensionRegistry/useExtensionRegistry";
import CompanyInfo from "./info.vue";
import ExtensionPointList from "@/shared/common/components/extension-point-list.vue";

// Everything a vi.mock factory reaches for must live in the hoisted block — the factories run before this module's
// own top-level bindings exist.
const mocks = await vi.hoisted(async () => {
  const { defineComponent, h, ref } = await import("vue");

  return {
    organization: ref<{ id: string; name: string } | null>(null),
    loadingUser: ref(false),
    permissions: ref<string[]>([]),
    NameEditor: defineComponent({
      props: { organizationId: String, name: String, editable: Boolean, loading: Boolean },
      setup: () => () => h("div"),
    }),
    LogoEditor: defineComponent({
      props: { organizationId: String, loading: Boolean },
      setup: () => () => h("div"),
    }),
    Addresses: defineComponent({
      props: { organizationId: String, editable: Boolean },
      setup: () => () => h("div"),
    }),
  };
});

vi.mock("@/core/composables", () => ({ usePageHead: vi.fn() }));

vi.mock("@/shared/account", () => ({
  useUser: () => ({
    loading: mocks.loadingUser,
    organization: mocks.organization,
    checkPermissions: (permission: string) => mocks.permissions.value.includes(permission),
  }),
}));

vi.mock("@/shared/company/components/company-addresses.vue", () => ({ default: mocks.Addresses }));
vi.mock("@/shared/company/components/company-logo-editor.vue", () => ({ default: mocks.LogoEditor }));
vi.mock("@/shared/company/components/company-name-editor.vue", () => ({ default: mocks.NameEditor }));

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

function mountPage() {
  const errorHandler = vi.fn();

  const wrapper = mount(CompanyInfo, {
    global: {
      plugins: [i18n],
      config: { errorHandler },
      components: { ExtensionPointList },
      stubs: { VcTypography: true },
    },
  });

  return {
    wrapper,
    errorHandler,
    nameEditor: () => wrapper.findComponent(mocks.NameEditor),
    logoEditor: () => wrapper.findComponent(mocks.LogoEditor),
    addresses: () => wrapper.findComponent(mocks.Addresses),
  };
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.organization.value = { id: "org-1", name: "Acme" };
  mocks.loadingUser.value = false;
  mocks.permissions.value = [XApiPermissions.CanEditOrganization];
});

describe("company info page", () => {
  it("renders a widget registered for the page", () => {
    const { register, unregister } = useExtensionRegistry();
    onTestFinished(() => unregister("companyInfo", "test-widget"));
    register("companyInfo", "test-widget", {
      component: { template: `<div data-test-id="plugin-widget" />` },
    });

    const { wrapper } = mountPage();

    expect(wrapper.find("[data-test-id='plugin-widget']").exists()).toBe(true);
  });

  it("gives the organization to its blocks", () => {
    const { nameEditor, logoEditor, addresses } = mountPage();

    expect(nameEditor().props()).toEqual({ organizationId: "org-1", name: "Acme", editable: true, loading: false });
    expect(logoEditor().props()).toEqual({ organizationId: "org-1", loading: false });
    expect(addresses().props()).toEqual({ organizationId: "org-1", editable: true });
  });

  it("leaves the name and the addresses to read without the edit permission", () => {
    mocks.permissions.value = [XApiPermissions.CanInviteUsers];
    const { nameEditor, logoEditor, addresses } = mountPage();

    expect(nameEditor().props("editable")).toBe(false);
    expect(logoEditor().exists()).toBe(false);
    expect(addresses().props("editable")).toBe(false);
  });

  it("blocks the name and the logo while the user is loading", async () => {
    const { nameEditor, logoEditor } = mountPage();

    mocks.loadingUser.value = true;
    await nextTick();

    expect(nameEditor().props("loading")).toBe(true);
    expect(logoEditor().props("loading")).toBe(true);
  });

  it("removes its blocks when the organization is gone, and leaves them the last id", async () => {
    const { errorHandler, nameEditor, logoEditor, addresses } = mountPage();
    const blocks = [nameEditor().vm, logoEditor().vm, addresses().vm];

    mocks.organization.value = null;
    await nextTick();

    expect(errorHandler).not.toHaveBeenCalled();
    expect([nameEditor(), logoEditor(), addresses()].map((block) => block.exists())).toEqual([false, false, false]);
    expect(blocks.map((block) => block.$props.organizationId)).toEqual(["org-1", "org-1", "org-1"]);
  });

  it("keeps its blocks mounted when the user is loaded again", async () => {
    const { nameEditor, logoEditor, addresses } = mountPage();
    const blocks = () => [nameEditor().vm, logoEditor().vm, addresses().vm];
    const before = blocks();

    mocks.organization.value = { id: "org-1", name: "Acme Inc" };
    await nextTick();

    expect(nameEditor().props("name")).toBe("Acme Inc");
    blocks().forEach((block, index) => expect(block).toBe(before[index]));
  });
});
