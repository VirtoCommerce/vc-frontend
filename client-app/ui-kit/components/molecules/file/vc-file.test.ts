import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import VcFile from "./vc-file.vue";
import VcImage from "@/ui-kit/components/atoms/image/vc-image.vue";

const kitIcons = import.meta.glob<string>("../../../images/file-types/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
});

const kitIcon = (name: string) => kitIcons[`../../../images/file-types/file-${name}.svg`];

function iconSrc(file: Partial<FileType>) {
  const wrapper = mount(VcFile, {
    props: { file: { name: "file", size: 1, status: "new", ...file } as FileType },
    global: {
      components: { VcImage },
      stubs: { VcButton: true },
      mocks: { $t: (key: string) => key, $n: (value: number) => value },
    },
  });

  return wrapper.get("img").attributes("src");
}

describe("VcFile icon", () => {
  // Without the app's `image.resolveFileName` a bare file name would never load, so each src is the kit's own file.
  it.each([
    ["image/jpeg", "image-jpeg"],
    ["image/png", "image-png"],
    ["application/pdf", "application-pdf"],
    ["application/msword", "application-msword"],
    ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application-msword"],
    ["application/vnd.ms-excel", "application-vnd.ms-excel"],
    ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application-vnd.ms-excel"],
    ["application/zip", "application-zip"],
    ["text/plain", "file"],
  ])("shows the kit's icon for %s", (contentType, name) => {
    expect(kitIcon(name)).toBeTruthy();
    expect(iconSrc({ contentType })).toBe(kitIcon(name));
  });

  it("shows the error icon for a failed file, whatever its type", () => {
    expect(iconSrc({ contentType: "application/pdf", status: "error" })).toBe(kitIcon("error"));
  });
});
