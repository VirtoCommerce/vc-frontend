import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createI18n } from "vue-i18n";
import CompanyInfo from "./info.vue";

// Everything a vi.mock factory reaches for must live in the hoisted block — the factories run before this module's
// own top-level bindings exist.
const mocks = await vi.hoisted(async () => {
  const { defineComponent, h, ref } = await import("vue");

  return {
    organization: ref<{ id: string; name: string } | null>(null),
    loadingUser: ref(false),
    canEdit: ref(true),
    NameEditor: defineComponent({
      props: { organizationId: String, name: String, editable: Boolean, loading: Boolean },
      setup: () => () => h("div"),
    }),
    LogoEditor: defineComponent({
      props: { organizationId: String, disabled: Boolean },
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
    checkPermissions: () => mocks.canEdit.value,
  }),
}));

vi.mock("@/shared/company", () => ({
  CompanyAddresses: mocks.Addresses,
  CompanyLogoEditor: mocks.LogoEditor,
  CompanyNameEditor: mocks.NameEditor,
}));

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

function mountPage() {
  const errorHandler = vi.fn();

  const wrapper = mount(CompanyInfo, {
    global: {
      plugins: [i18n],
      config: { errorHandler },
      stubs: { VcTypography: true, ExtensionPointList: true },
    },
  });

  return {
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
  mocks.canEdit.value = true;
});

describe("company info page", () => {
  it("gives the organization to its blocks", () => {
    const { nameEditor, logoEditor, addresses } = mountPage();

    expect(nameEditor().props()).toEqual({ organizationId: "org-1", name: "Acme", editable: true, loading: false });
    expect(logoEditor().props()).toEqual({ organizationId: "org-1", disabled: false });
    expect(addresses().props()).toEqual({ organizationId: "org-1", editable: true });
  });

  it("leaves the name and the addresses to read without the edit permission", () => {
    mocks.canEdit.value = false;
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
    expect(logoEditor().props("disabled")).toBe(true);
  });

  it("does not throw when the organization becomes null", async () => {
    const { errorHandler, nameEditor, addresses } = mountPage();

    mocks.organization.value = null;
    await nextTick();

    expect(errorHandler).not.toHaveBeenCalled();
    expect(nameEditor().props("name")).toBeUndefined();
    expect(addresses().exists()).toBe(true);
  });
});
