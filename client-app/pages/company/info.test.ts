import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { useExtensionRegistry } from "@/shared/common/composables/extensionRegistry/useExtensionRegistry";
import enMessages from "@/ui-kit/locales/en.json";
import CompanyInfo from "./info.vue";
import type { MemberAddressType } from "@/core/api/graphql/types";
import ExtensionPointList from "@/shared/common/components/extension-point-list.vue";

// Everything a vi.mock factory reaches for must live in the hoisted block — the factories run before this module's
// own top-level bindings exist.
const mocks = await vi.hoisted(async () => {
  const { computed, defineComponent, h, ref } = await import("vue");
  const cardProps = { address: { type: Object, required: true } } as const;

  const files = ref<FileType[]>([]);

  return {
    files,
    addresses: ref<MemberAddressType[]>([]),
    canEdit: ref(true),
    addToFavorite: vi.fn(),
    removeFromFavorite: vi.fn(),
    openModal: vi.fn(),
    removeAddresses: vi.fn(),
    Card: defineComponent({
      name: "CompanyAddressCardStub",
      props: cardProps,

      setup:
        (_, { slots }) =>
        () =>
          h("div", slots.actions?.()),
    }),
    Menu: defineComponent({
      name: "AddressDropdownMenuStub",
      props: { ...cardProps, compact: Boolean, ariaLabel: String },
      setup: () => () => h("div"),
    }),
    Table: defineComponent({
      name: "TableStub",
      props: { items: { type: Array, default: () => [] }, mobileCards: Boolean, mobileBreakpoint: String },

      setup:
        (props, { slots }) =>
        () =>
          h("div", [props.items.map((item) => slots["mobile-item"]?.({ item })), slots["desktop-body"]?.()]),
    }),
    uploadedFiles: computed(() => files.value.filter((file) => file.status === "uploaded")),
    fileOptions: ref({ allowedExtensions: [] as string[], maxFileSize: 0, maxFileCount: 0, unavailable: false }),
    fetchFileOptions: vi.fn(),
    uploadFiles: vi.fn(),
    FilePicker: defineComponent({
      name: "FilePickerStub",
      props: { disabled: Boolean, files: { type: Array, default: () => [] } },
      emits: { addFiles: (items: INewFile[]) => Array.isArray(items) },

      setup:
        (props, { slots }) =>
        () =>
          h("div", [
            slots.custom?.({ openFilePicker: vi.fn(), onFileDrop: vi.fn(), disabled: props.disabled }),
            slots.default?.(),
          ]),
    }),
    Empty: defineComponent({ setup: () => () => h("div") }),
  };
});

vi.mock("@/core/composables", async () => {
  const { ref } = await import("vue");
  return {
    usePageHead: vi.fn(),
    useWhiteLabeling: () => ({
      whiteLabelingLogoUrl: ref(""),
      fetchWhiteLabelingSettings: vi.fn(),
      isOrganizationLogoUploaded: ref(false),
    }),
  };
});

vi.mock("@/shared/account", async () => {
  const { ref } = await import("vue");
  return {
    AddressDropdownMenu: mocks.Menu,
    useUser: () => ({
      loading: ref(false),
      organization: ref({ id: "org-1", name: "Acme" }),
      checkPermissions: () => mocks.canEdit.value,
    }),
  };
});

vi.mock("@/shared/company", async () => {
  const { ref } = await import("vue");
  return {
    AddOrUpdateCompanyAddressModal: mocks.Empty,
    CompanyAddressCard: mocks.Card,
    useCurrentOrganizationAddresses: () => ({
      addresses: mocks.addresses,
      sort: ref({ column: "", direction: "" }),
      page: ref(1),
      pages: ref(1),
      removeAddresses: mocks.removeAddresses,
      addOrUpdateAddresses: vi.fn(),
      addAddressToFavorite: mocks.addToFavorite,
      removeAddressFromFavorite: mocks.removeFromFavorite,
      loading: ref(false),
    }),
    useOrganization: () => ({ loading: ref(false), updateOrganization: vi.fn() }),
    useOrganizationLogo: () => ({ loading: ref(false), updateLogo: vi.fn() }),
  };
});

vi.mock("@/shared/files", async () => {
  const { ref } = await import("vue");
  return {
    useFiles: () => ({
      files: mocks.files,
      uploadedFiles: mocks.uploadedFiles,
      addFiles: (items: INewFile[]) => mocks.files.value.push(...items),
      validateFiles: vi.fn(),
      uploadFiles: mocks.uploadFiles,
      removeFiles: vi.fn(),
      fetchOptions: mocks.fetchFileOptions,
      options: mocks.fileOptions,
      hasFailedFiles: ref(false),
    }),
  };
});

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: mocks.openModal, closeModal: vi.fn() }) }));
vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ success: vi.fn(), warning: vi.fn() }) }));
vi.mock("@/ui-kit/components", () => ({ VcConfirmationModal: mocks.Empty }));

const SLOT = { template: "<div><slot /></div>" };

function newFile(name: string): INewFile {
  return { name, size: 1, contentType: "image/png", status: "new", progress: 0, file: new File([], name) };
}

function mountPage() {
  const errorHandler = vi.fn();
  const i18n = createI18n({
    locale: "en",
    legacy: false,
    messages: { en: { ...enMessages, common: { labels: { actions_for: "Actions for {name}" } } } },
    missingWarn: false,
  });

  const wrapper = mount(CompanyInfo, {
    global: {
      plugins: [i18n],
      config: { errorHandler },
      components: { ExtensionPointList },
      stubs: {
        VcFilePicker: mocks.FilePicker,
        VcWidget: SLOT,
        VcLabel: SLOT,
        VcTypography: SLOT,
        VcInput: true,
        VcButton: true,
        VcImage: true,
        VcAlert: true,
        VcTable: mocks.Table,
        VcEmptyView: true,
        VcTooltip: true,
        VcChip: true,
        VcIcon: true,
      },
    },
  });

  return { wrapper, errorHandler, picker: () => wrapper.findComponent(mocks.FilePicker) };
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.files.value = [];
  mocks.addresses.value = [];
  mocks.canEdit.value = true;
  mocks.fileOptions.value = { allowedExtensions: [], maxFileSize: 0, maxFileCount: 0, unavailable: false };
  vi.resetAllMocks();
  mocks.openModal.mockReturnValue(vi.fn());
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

  it("renders the logo requirements after the file options load, without an i18n error", async () => {
    mocks.fetchFileOptions.mockImplementation(async () => {
      await Promise.resolve();
      mocks.fileOptions.value = { ...mocks.fileOptions.value, allowedExtensions: [".jpg", ".png"], maxFileSize: 1024 };
    });

    const { wrapper, errorHandler } = mountPage();
    await flushPromises();

    expect(errorHandler).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("JPG, PNG");
  });

  it("disables the logo picker while any file is uploading", async () => {
    const { picker } = mountPage();
    await flushPromises();

    expect(picker().props("disabled")).toBe(false);

    mocks.files.value = [
      { ...newFile("a.png"), status: "attached", url: "/a.png" },
      { ...newFile("b.png"), status: "uploading" },
    ];
    await flushPromises();

    expect(picker().props("disabled")).toBe(true);
  });

  it("keeps the page working when the picked logo is not uploaded", async () => {
    const { picker, errorHandler } = mountPage();
    await flushPromises();

    mocks.uploadFiles.mockImplementation(() => {
      mocks.files.value[0].status = "error";
    });
    picker().vm.$emit("addFiles", [newFile("too-big.png")]);
    await flushPromises();

    expect(errorHandler).not.toHaveBeenCalled();
  });

  it("shows the preview of an uploaded logo", async () => {
    const { wrapper, picker } = mountPage();
    await flushPromises();

    mocks.uploadFiles.mockImplementation(() => {
      Object.assign(mocks.files.value[0], { status: "uploaded", id: "f-1", url: "/logo.png" });
    });
    picker().vm.$emit("addFiles", [newFile("logo.png")]);
    await flushPromises();

    expect(wrapper.findComponent({ name: "VcImage" }).attributes("src")).toBe("/logo.png");
  });
});

describe("company info page: mobile address cards", () => {
  const plain = { id: "a-1", isDefault: false, isFavorite: false, postalCode: "1" } as MemberAddressType;
  const favorite = { ...plain, id: "a-2", isFavorite: true } as MemberAddressType;

  it("turns the rows into cards below lg", () => {
    mocks.addresses.value = [plain, favorite];
    const { wrapper } = mountPage();

    expect(wrapper.findComponent(mocks.Table).props()).toMatchObject({ mobileCards: true, mobileBreakpoint: "lg" });
    expect(wrapper.findAllComponents(mocks.Card).map((card) => card.props("address"))).toEqual([plain, favorite]);
  });

  it("gives the menu to those who can edit the organization only", async () => {
    mocks.addresses.value = [plain];
    const { wrapper } = mountPage();

    expect(wrapper.findComponent(mocks.Menu).props()).toMatchObject({ address: plain, compact: true });

    mocks.canEdit.value = false;
    await flushPromises();

    expect(wrapper.findComponent(mocks.Card).exists()).toBe(true);
    expect(wrapper.findComponent(mocks.Menu).exists()).toBe(false);
  });

  it("runs the menu's actions on the card's address", async () => {
    mocks.addresses.value = [plain, favorite];
    const { wrapper } = mountPage();
    const [plainMenu, favoriteMenu] = wrapper.findAllComponents(mocks.Menu);

    plainMenu.vm.$emit("toggleFavorite");
    favoriteMenu.vm.$emit("toggleFavorite");
    await flushPromises();

    expect(mocks.addToFavorite).toHaveBeenCalledExactlyOnceWith("a-1");
    expect(mocks.removeFromFavorite).toHaveBeenCalledExactlyOnceWith("a-2");

    favoriteMenu.vm.$emit("edit");
    expect(mocks.openModal).toHaveBeenLastCalledWith(
      expect.objectContaining({ component: mocks.Empty, props: expect.objectContaining({ address: favorite }) }),
    );

    plainMenu.vm.$emit("delete");
    expect(mocks.openModal).toHaveBeenLastCalledWith(expect.objectContaining({ component: "VcConfirmationModal" }));

    await mocks.openModal.mock.lastCall![0].props.onConfirm();
    expect(mocks.removeAddresses).toHaveBeenCalledExactlyOnceWith([plain]);
  });

  it("names the menus of the card and of the table row after the street and the city", () => {
    mocks.addresses.value = [
      { ...plain, line1: "Main st 1", line2: "Suite 5", city: "Boston" },
      { ...favorite, line1: "Main st 1", line2: "Suite 5", city: "Austin" },
    ];
    const names = ["Actions for Main st 1, Suite 5, Boston", "Actions for Main st 1, Suite 5, Austin"];
    const menus = mountPage().wrapper.findAllComponents(mocks.Menu);

    expect(menus.map((menu) => menu.props("compact"))).toEqual([true, true, false, false]);
    expect(menus.map((menu) => menu.props("ariaLabel"))).toEqual([...names, ...names]);
  });
});
