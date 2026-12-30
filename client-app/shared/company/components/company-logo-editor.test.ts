import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import enMessages from "@/ui-kit/locales/en.json";
import CompanyLogoEditor from "./company-logo-editor.vue";

const mocks = await vi.hoisted(async () => {
  const { computed, defineComponent, h, ref } = await import("vue");
  const files = ref<FileType[]>([]);

  return {
    files,
    uploadedFiles: computed(() => files.value.filter((file) => file.status === "uploaded")),
    hasFailedFiles: computed(() => files.value.some((file) => file.status === "error")),
    fileOptions: ref({ allowedExtensions: [] as string[], maxFileSize: 0, maxFileCount: 0, unavailable: false }),
    fetchFileOptions: vi.fn(),
    uploadFiles: vi.fn(),
    removeFiles: vi.fn(),
    savedLogoUrl: ref(""),
    logoUploaded: ref(false),
    fetchWhiteLabelingSettings: vi.fn(),
    isSaving: ref(false),
    updateLogo: vi.fn(),
    notify: vi.fn(),
    openModal: vi.fn(),
    closeModal: vi.fn(),
    FilePicker: defineComponent({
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
    Button: defineComponent({
      props: { icon: String, disabled: Boolean, loading: Boolean },
      emits: { click: () => true },
      setup: () => () => h("div"),
    }),
    Alert: defineComponent({
      props: { color: String },

      setup:
        (_, { slots }) =>
        () =>
          h("div", slots.default?.()),
    }),
    Modal: defineComponent({ setup: () => () => h("div") }),
  };
});

vi.mock("@/core/composables", () => ({
  useWhiteLabeling: () => ({
    whiteLabelingLogoUrl: mocks.savedLogoUrl,
    fetchWhiteLabelingSettings: mocks.fetchWhiteLabelingSettings,
    isOrganizationLogoUploaded: mocks.logoUploaded,
  }),
}));

vi.mock("@/shared/files", () => ({
  useFiles: () => ({
    files: mocks.files,
    uploadedFiles: mocks.uploadedFiles,
    addFiles: (items: INewFile[]) => mocks.files.value.push(...items),
    validateFiles: vi.fn(),
    uploadFiles: mocks.uploadFiles,
    removeFiles: mocks.removeFiles,
    fetchOptions: mocks.fetchFileOptions,
    options: mocks.fileOptions,
    hasFailedFiles: mocks.hasFailedFiles,
  }),
}));

vi.mock("../composables/useOrganizationLogo", () => ({
  useOrganizationLogo: () => ({ loading: mocks.isSaving, updateLogo: mocks.updateLogo }),
}));
vi.mock("@/shared/modal", () => ({
  useModal: () => ({ openModal: mocks.openModal, closeModal: mocks.closeModal }),
}));
vi.mock("@/shared/notification", () => ({
  useNotifications: () => ({ success: mocks.notify, warning: mocks.notify }),
}));
vi.mock("@/ui-kit/components", () => ({ VcConfirmationModal: mocks.Modal }));

const SLOT = { template: "<div><slot /></div>" };

function newFile(name: string): INewFile {
  return { name, size: 1, contentType: "image/png", status: "new", progress: 0, file: new File([], name) };
}

async function mountEditor(props: { loading?: boolean } = {}) {
  const errorHandler = vi.fn();
  const i18n = createI18n({ locale: "en", legacy: false, messages: { en: enMessages }, missingWarn: false });

  const wrapper = mount(CompanyLogoEditor, {
    props: { organizationId: "org-1", ...props },
    global: {
      plugins: [i18n],
      config: { errorHandler },
      stubs: {
        VcFilePicker: mocks.FilePicker,
        VcButton: mocks.Button,
        VcAlert: mocks.Alert,
        VcWidget: SLOT,
        VcLabel: SLOT,
        VcImage: true,
      },
    },
  });
  await flushPromises();

  return {
    wrapper,
    errorHandler,
    picker: () => wrapper.findComponent(mocks.FilePicker),
    preview: () => wrapper.findComponent({ name: "VcImage" }),
    button: (icon: string) => wrapper.findAllComponents(mocks.Button).find((item) => item.props("icon") === icon),
  };
}

function uploadAs(result: Partial<FileType>) {
  mocks.uploadFiles.mockImplementation(() => {
    Object.assign(mocks.files.value[0], result);
  });
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.files.value = [];
  mocks.savedLogoUrl.value = "";
  mocks.logoUploaded.value = false;
  mocks.isSaving.value = false;
  mocks.fileOptions.value = { allowedExtensions: [], maxFileSize: 0, maxFileCount: 0, unavailable: false };
  vi.resetAllMocks();
});

describe("CompanyLogoEditor", () => {
  it("renders the logo requirements after the file options load, without an i18n error", async () => {
    mocks.fetchFileOptions.mockImplementation(async () => {
      await Promise.resolve();
      mocks.fileOptions.value = { ...mocks.fileOptions.value, allowedExtensions: [".jpg", ".png"], maxFileSize: 1024 };
    });

    const { wrapper, errorHandler } = await mountEditor();

    expect(errorHandler).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("JPG, PNG");
    expect(mocks.fileOptions.value.maxFileCount).toBe(1);
  });

  it("disables the logo picker while any file is uploading", async () => {
    const { picker } = await mountEditor();
    expect(picker().props("disabled")).toBe(false);

    mocks.files.value = [
      { ...newFile("a.png"), status: "attached", url: "/a.png" },
      { ...newFile("b.png"), status: "uploading" },
    ];
    await flushPromises();

    expect(picker().props("disabled")).toBe(true);
  });

  it("disables the logo picker while the logo is being saved and while the organization is loading", async () => {
    const { wrapper, picker } = await mountEditor();

    mocks.isSaving.value = true;
    await flushPromises();
    expect(picker().props("disabled")).toBe(true);

    mocks.isSaving.value = false;
    await wrapper.setProps({ loading: true });
    expect(picker().props("disabled")).toBe(true);
  });

  it("tells that the logo can not be uploaded", async () => {
    mocks.fileOptions.value.unavailable = true;
    const { wrapper, picker } = await mountEditor();

    expect(picker().props("disabled")).toBe(true);
    expect(wrapper.findComponent(mocks.Alert).props("color")).toBe("warning");
  });

  it("keeps working when the picked logo is not uploaded, and announces the error", async () => {
    const { wrapper, picker, preview, errorHandler } = await mountEditor();

    uploadAs({ status: "error", errorMessage: "Too big" });
    picker().vm.$emit("addFiles", [newFile("too-big.png")]);
    await flushPromises();

    expect(errorHandler).not.toHaveBeenCalled();
    expect(preview().exists()).toBe(false);
    expect(wrapper.findComponent(mocks.Alert).text()).toBe("Too big");
    expect(wrapper.findComponent(mocks.Alert).attributes("role")).toBe("alert");
  });

  it("shows the preview of an uploaded logo and saves it", async () => {
    const { picker, preview, button } = await mountEditor();

    uploadAs({ status: "uploaded", id: "f-1", url: "/logo.png" });
    picker().vm.$emit("addFiles", [newFile("logo.png")]);
    await flushPromises();

    expect(preview().attributes("src")).toBe("/logo.png");
    expect(button("delete-thin")).toBeUndefined();

    button("save-v2")!.vm.$emit("click");
    await flushPromises();

    expect(mocks.updateLogo).toHaveBeenCalledExactlyOnceWith("org-1", "/logo.png");
    expect(mocks.fetchWhiteLabelingSettings).toHaveBeenCalledOnce();
    expect(mocks.files.value).toEqual([]);
  });

  it("deletes the saved logo after a confirmation", async () => {
    mocks.savedLogoUrl.value = "/saved.png";
    mocks.logoUploaded.value = true;
    const { preview, button } = await mountEditor();

    expect(preview().attributes("src")).toBe("/saved.png");
    expect(button("save-v2")).toBeUndefined();

    button("delete-thin")!.vm.$emit("click");
    expect(mocks.updateLogo).not.toHaveBeenCalled();
    expect(mocks.openModal).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ component: mocks.Modal }));

    mocks.openModal.mock.lastCall![0].props.onConfirm();
    await flushPromises();

    expect(mocks.closeModal).toHaveBeenCalledOnce();
    expect(mocks.removeFiles).toHaveBeenCalledOnce();
    expect(mocks.updateLogo).toHaveBeenCalledExactlyOnceWith("org-1", "");
    expect(mocks.fetchWhiteLabelingSettings).toHaveBeenCalledOnce();
    expect(preview().exists()).toBe(false);
  });

  it("does not start from a logo that the organization did not upload, and does not let delete it", async () => {
    mocks.savedLogoUrl.value = "/default.png";
    const { picker, preview, button } = await mountEditor();
    expect(preview().exists()).toBe(false);

    uploadAs({ status: "uploaded", id: "f-1", url: "/default.png" });
    picker().vm.$emit("addFiles", [newFile("logo.png")]);
    await flushPromises();

    expect(button("delete-thin")!.props("disabled")).toBe(true);
  });

  it("names the icon-only buttons", async () => {
    mocks.savedLogoUrl.value = "/saved.png";
    mocks.logoUploaded.value = true;
    const { picker, button } = await mountEditor();
    const name = (icon: string) => button(icon)!.attributes("aria-label");

    expect(name("edit")).toBe("common.buttons.edit");
    expect(name("delete-thin")).toBe("common.buttons.delete");

    uploadAs({ status: "uploaded", id: "f-1", url: "/logo.png" });
    picker().vm.$emit("addFiles", [newFile("logo.png")]);
    await flushPromises();
    expect(name("save-v2")).toBe("pages.company.info.buttons.save_logo");
  });

  it("shows on the edit button that a logo is uploading, on the save button that it is being saved", async () => {
    const { picker, button } = await mountEditor();
    uploadAs({ status: "uploaded", id: "f-1", url: "/logo.png" });
    picker().vm.$emit("addFiles", [newFile("logo.png")]);
    await flushPromises();
    const loading = () => ["edit", "save-v2"].map((icon) => button(icon)!.props("loading"));

    expect(loading()).toEqual([false, false]);

    mocks.files.value = [{ ...newFile("b.png"), status: "uploading" }];
    await flushPromises();
    expect(loading()).toEqual([true, false]);

    mocks.files.value = [];
    mocks.isSaving.value = true;
    await flushPromises();
    expect(loading()).toEqual([false, true]);
  });

  it("shows on the delete button that the logo is being deleted", async () => {
    mocks.savedLogoUrl.value = "/saved.png";
    mocks.logoUploaded.value = true;
    const { button } = await mountEditor();
    expect(button("delete-thin")!.props("loading")).toBe(false);

    mocks.isSaving.value = true;
    await flushPromises();
    expect(button("delete-thin")!.props("loading")).toBe(true);
  });

  it("shows on every button that the organization is loading", async () => {
    mocks.savedLogoUrl.value = "/saved.png";
    mocks.logoUploaded.value = true;
    const { wrapper, picker, button } = await mountEditor({ loading: true });
    const loading = (...icons: string[]) => icons.map((icon) => button(icon)!.props("loading"));
    expect(loading("edit", "delete-thin")).toEqual([true, true]);

    uploadAs({ status: "uploaded", id: "f-1", url: "/logo.png" });
    picker().vm.$emit("addFiles", [newFile("logo.png")]);
    await flushPromises();
    expect(loading("edit", "save-v2")).toEqual([true, true]);

    await wrapper.setProps({ loading: false });
    expect(loading("edit", "save-v2")).toEqual([false, false]);
  });

  it("deletes the logo of its organization when the dialog is confirmed after the editor is gone", async () => {
    mocks.savedLogoUrl.value = "/saved.png";
    mocks.logoUploaded.value = true;
    const { wrapper, button } = await mountEditor();

    button("delete-thin")!.vm.$emit("click");
    wrapper.unmount();
    mocks.openModal.mock.lastCall![0].props.onConfirm();
    await flushPromises();

    expect(mocks.updateLogo).toHaveBeenCalledExactlyOnceWith("org-1", "");
    expect(mocks.notify).toHaveBeenCalledOnce();
  });
});
