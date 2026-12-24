import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import postcss from "postcss";
import { compileString } from "sass";
import tailwindcss from "tailwindcss";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";
import { VcInputDetails } from "@/ui-kit/components/atoms";
import { createWrapperFactory } from "@/ui-kit/test-mocks/wrapper-factory";
import { uiKitPreset } from "../../../tailwind-preset";
import VcDateInput from "../date-input/vc-date-input.vue";
import VcInput from "./vc-input.vue";
import type { DirectiveBinding } from "vue";

enableAutoUnmount(afterEach);

// Not `new URL("…", import.meta.url)`: Vite rewrites that literal form into an http:// dev-server URL.
const HERE = path.dirname(fileURLToPath(import.meta.url));
// Relative to the kit, not to client-app: the kit's own repository has no client-app folder.
const KIT = path.resolve(HERE, "../../..");
const KIT_ALIAS = "@/ui-kit/";

async function compileInputStyles(): Promise<string> {
  const { css } = compileString(readFileSync(path.join(HERE, "vc-input.scss"), "utf8"), {
    importers: [
      {
        findFileUrl: (url) =>
          url.startsWith(KIT_ALIAS) ? pathToFileURL(path.join(KIT, url.slice(KIT_ALIAS.length))) : null,
      },
    ],
  });
  const tailwind = tailwindcss({ presets: [uiKitPreset], content: [{ raw: "" }] });

  return (await postcss([tailwind]).process(css, { from: undefined })).css;
}

const stubs = { VcLabel: true, VcButton: true, VcIcon: true, VcTooltip: true };

// The factory's no-op stub would leave the message element empty.
const directives = {
  "html-safe": {
    mounted: (el: HTMLElement, binding: DirectiveBinding<string>) => {
      el.textContent = binding.value;
    },
  },
};

const createInputWrapper = createWrapperFactory(mount, VcInput, {
  global: { components: { VcInputDetails }, stubs, directives },
});

const createDateInputWrapper = createWrapperFactory(mount, VcDateInput, {
  global: { components: { VcInput, VcInputDetails }, stubs },
});

describe("VcInput hideDetails", () => {
  it("renders the details row by default", () => {
    const wrapper = createInputWrapper({ props: { modelValue: "" } });
    expect(wrapper.findComponent({ name: "VcInputDetails" }).exists()).toBe(true);
  });

  it("does not render the details row when hideDetails is true", () => {
    const wrapper = createInputWrapper({ props: { modelValue: "", hideDetails: true } });
    expect(wrapper.findComponent({ name: "VcInputDetails" }).exists()).toBe(false);
  });
});

// VCST-5533: VcSelect depends on this too.
describe("VcInput aria-describedby", () => {
  it("omits aria-describedby when hideDetails is true", () => {
    const wrapper = createInputWrapper({ props: { modelValue: "", hideDetails: true, message: "x" } });
    expect(wrapper.find("input").attributes("aria-describedby")).toBeUndefined();
  });

  it("keeps a forwarded aria-describedby when it renders no details row of its own", () => {
    const wrapper = createInputWrapper({
      props: { modelValue: "", hideDetails: true, message: "x", aria: { "aria-describedby": "outer-id" } },
    });
    expect(wrapper.find("input").attributes("aria-describedby")).toBe("outer-id");
  });

  it("keeps a consumer-supplied description id", () => {
    const wrapper = createInputWrapper({
      props: { aria: { "aria-describedby": "external-error" } },
    });

    expect(wrapper.get("input").attributes("aria-describedby")).toBe("external-error");
  });

  it("references the details element when only a message is set", () => {
    const wrapper = createInputWrapper({ props: { message: "Too short" } });

    const detailsId = wrapper.get(".vc-input-details").attributes("id");
    expect(wrapper.get("input").attributes("aria-describedby")).toBe(detailsId);
  });

  it("merges the consumer-supplied id with the internal details id", () => {
    const wrapper = createInputWrapper({
      props: { message: "Too short", aria: { "aria-describedby": "external-error" } },
    });

    const describedBy = wrapper.get("input").attributes("aria-describedby")!.split(" ");
    const detailsId = wrapper.get(".vc-input-details").attributes("id");

    expect(detailsId).toBeTruthy();
    expect(describedBy).toContain(detailsId);
    expect(describedBy).toContain("external-error");
  });

  it("is absent when there is nothing to describe", () => {
    const wrapper = createInputWrapper();

    expect(wrapper.get("input").attributes("aria-describedby")).toBeUndefined();
  });

  it("every referenced id resolves to a rendered element", () => {
    const wrapper = createInputWrapper({
      props: { message: "Too short", counter: true, maxlength: 10 },
    });

    const describedBy = wrapper.get("input").attributes("aria-describedby")!.split(" ");
    describedBy.forEach((id) => {
      expect(wrapper.find(`#${id}`).exists()).toBe(true);
    });
  });
});

describe("VcInput focus modality", () => {
  it("marks pointer-driven focus", async () => {
    const wrapper = createInputWrapper({ props: { readonly: true } });

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
    await nextTick();

    expect(wrapper.classes()).not.toContain("vc-input--pointer-modality");

    document.dispatchEvent(new PointerEvent("pointerdown"));
    await nextTick();

    expect(wrapper.classes()).toContain("vc-input--pointer-modality");
  });

  it("drops the mark as soon as a key is pressed", async () => {
    const wrapper = createInputWrapper({ props: { readonly: true } });

    document.dispatchEvent(new PointerEvent("pointerdown"));
    await nextTick();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
    await nextTick();

    expect(wrapper.classes()).not.toContain("vc-input--pointer-modality");
  });

  it.each([
    ["Shift alone", { key: "Shift", shiftKey: true }],
    ["Meta alone", { key: "Meta", metaKey: true }],
    ["Control alone", { key: "Control", ctrlKey: true }],
    ["Alt alone", { key: "Alt", altKey: true }],
    ["AltGraph alone", { key: "AltGraph" }],
    ["a Cmd+C copy", { key: "c", metaKey: true }],
    ["a Ctrl+C copy", { key: "c", ctrlKey: true }],
  ])("keeps the mark on %s, which moves no focus", async (_label, init) => {
    const wrapper = createInputWrapper({ props: { readonly: true } });

    document.dispatchEvent(new PointerEvent("pointerdown"));
    document.dispatchEvent(new KeyboardEvent("keydown", init));
    await nextTick();

    expect(wrapper.classes()).toContain("vc-input--pointer-modality");
  });

  it("drops the mark on a modified navigation key such as Shift+Tab", async () => {
    const wrapper = createInputWrapper({ props: { readonly: true } });

    document.dispatchEvent(new PointerEvent("pointerdown"));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true }));
    await nextTick();

    expect(wrapper.classes()).not.toContain("vc-input--pointer-modality");
  });

  it("keeps the mark across a blur, since the pointer is still what is driving", async () => {
    const wrapper = createInputWrapper({ props: { readonly: true } });

    document.dispatchEvent(new PointerEvent("pointerdown"));
    await nextTick();
    await wrapper.get("input").trigger("blur");

    expect(wrapper.classes()).toContain("vc-input--pointer-modality");
    expect(wrapper.emitted("blur")).toHaveLength(1);
  });

  it("reads the modality even when a handler stops the event", async () => {
    const wrapper = createInputWrapper({ props: { readonly: true } });
    const stopper = document.createElement("div");

    stopper.addEventListener("pointerdown", (event) => event.stopPropagation());
    stopper.addEventListener("keydown", (event) => event.stopPropagation());
    document.body.append(stopper);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));

    stopper.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    await nextTick();

    expect(wrapper.classes()).toContain("vc-input--pointer-modality");

    stopper.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    await nextTick();

    expect(wrapper.classes()).not.toContain("vc-input--pointer-modality");

    stopper.remove();
  });

  it("leaves an editable field unmarked", async () => {
    const wrapper = createInputWrapper();

    document.dispatchEvent(new PointerEvent("pointerdown"));
    await nextTick();

    expect(wrapper.classes()).not.toContain("vc-input--pointer-modality");
  });
});

// The ring is CSS alone, so these run VcInput's own stylesheet through jsdom's cascade.
describe("VcInput focus ring", () => {
  // getComputedStyle resolves var(), so the ring tokens get values and the ring is found by a colour nothing else uses.
  const RING = "rgb(1, 2, 3)";
  const style = document.createElement("style");

  beforeAll(async () => {
    const tokens = `:root { --vc-focus-ring-width: 2px; --vc-focus-ring-color: ${RING}; }`;
    style.textContent = `${tokens}\n${await compileInputStyles()}`;
    document.head.append(style);
  });

  afterAll(() => style.remove());

  beforeEach(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
  });

  // The input's parent is the container, the element that draws the ring.
  function outline(wrapper: ReturnType<typeof createInputWrapper>): string {
    return getComputedStyle(wrapper.get("input").element.parentElement!).outline;
  }

  it("rings an expanded field while it holds focus", async () => {
    const wrapper = createInputWrapper({
      props: { readonly: true, aria: { "aria-expanded": "true" } },
      attachTo: document.body,
    });

    wrapper.get("input").element.focus();
    await nextTick();

    expect(outline(wrapper)).toContain(RING);
  });

  it("does not ring an expanded field without focus, as with an always-open inline list", () => {
    const wrapper = createInputWrapper({
      props: { type: "search", aria: { role: "combobox", "aria-expanded": "true" } },
      attachTo: document.body,
    });

    expect(outline(wrapper)).not.toContain(RING);
  });

  it("does not ring a read-only field focused by pointer unless it is expanded", async () => {
    const wrapper = createInputWrapper({
      props: { readonly: true, aria: { "aria-expanded": "false" } },
      attachTo: document.body,
    });

    wrapper.get("input").element.focus();
    await nextTick();

    expect(outline(wrapper)).toContain(RING);

    document.dispatchEvent(new PointerEvent("pointerdown"));
    await nextTick();

    expect(outline(wrapper)).not.toContain(RING);

    await wrapper.setProps({ aria: { "aria-expanded": "true" } });

    expect(outline(wrapper)).toContain(RING);
  });

  it("never rings a seamless field, even expanded and focused", async () => {
    const wrapper = createInputWrapper({
      props: { seamless: true, aria: { "aria-expanded": "true" } },
      attachTo: document.body,
    });

    wrapper.get("input").element.focus();
    await nextTick();

    expect(outline(wrapper)).not.toContain(RING);
  });
});

// VCST-5912: the error state was visual only, so assistive tech never heard about it.
describe("VcInput aria-invalid", () => {
  it("is absent on an untouched input", () => {
    const wrapper = createInputWrapper();

    expect(wrapper.get("input").attributes("aria-invalid")).toBeUndefined();
  });

  it("is absent while the error state is off", () => {
    const wrapper = createInputWrapper({ props: { error: false, message: "Hint" } });

    expect(wrapper.get("input").attributes("aria-invalid")).toBeUndefined();
  });

  it("follows the error state", () => {
    const wrapper = createInputWrapper({ props: { error: true } });

    expect(wrapper.get("input").attributes("aria-invalid")).toBe("true");
  });

  it("pairs the flag with the message it describes", () => {
    const wrapper = createInputWrapper({ props: { error: true, message: "Enter a whole number" } });

    const input = wrapper.get("input");
    const details = wrapper.get(".vc-input-details");

    expect(input.attributes("aria-invalid")).toBe("true");
    expect(input.attributes("aria-describedby")).toBe(details.attributes("id"));
    expect(details.text()).toContain("Enter a whole number");
  });

  it.each(["false", "grammar", "spelling"])("lets the consumer-supplied %s win over the error state", (token) => {
    const wrapper = createInputWrapper({ props: { error: true, aria: { "aria-invalid": token } } });

    expect(wrapper.get("input").attributes("aria-invalid")).toBe(token);
  });

  // An unrecognised token means "true" per ARIA, and axe flags it as aria-valid-attr-value.
  it.each([0, 1, "yes"])("collapses the unusable consumer value %j to true", (value) => {
    const wrapper = createInputWrapper({ props: { aria: { "aria-invalid": value } } });

    expect(wrapper.get("input").attributes("aria-invalid")).toBe("true");
  });

  it("treats a null consumer value as unset rather than as an override", () => {
    const wrapper = createInputWrapper({
      props: { error: true, aria: { "aria-invalid": null } },
    });

    expect(wrapper.get("input").attributes("aria-invalid")).toBe("true");
  });

  it("treats an empty consumer value as unset, which ARIA reads as not invalid", () => {
    const wrapper = createInputWrapper({ props: { aria: { "aria-invalid": "" } } });

    expect(wrapper.get("input").attributes("aria-invalid")).toBeUndefined();
  });

  it("stays absent when neither the error state nor the consumer asks for it", () => {
    const wrapper = createInputWrapper({ props: { aria: { "aria-invalid": null } } });

    expect(wrapper.get("input").attributes("aria-invalid")).toBeUndefined();
  });
});

describe("VcInput aria-required", () => {
  it("is exposed when the field is required", () => {
    const wrapper = createInputWrapper({ props: { label: "Email", required: true } });

    expect(wrapper.get("input").attributes("aria-required")).toBe("true");
  });

  it("is absent on an optional field", () => {
    const wrapper = createInputWrapper({ props: { label: "Email" } });

    expect(wrapper.get("input").attributes("aria-required")).toBeUndefined();
  });

  it("does not switch on native validation", () => {
    const wrapper = createInputWrapper({ props: { required: true } });

    expect(wrapper.get("input").attributes("required")).toBeUndefined();
  });

  it.each(["false", "FALSE", "False"])("lets a consumer-supplied %j win over required", (value) => {
    const wrapper = createInputWrapper({ props: { required: true, aria: { "aria-required": value } } });

    expect(wrapper.get("input").attributes("aria-required")).toBe("false");
  });

  it.each(["true", "TRUE", "True"])("maps the consumer value %j to true on an optional field", (value) => {
    const wrapper = createInputWrapper({ props: { aria: { "aria-required": value } } });

    expect(wrapper.get("input").attributes("aria-required")).toBe("true");
  });

  it.each([null, "", "0", "no", "off", "yes", 0, 1])("treats the consumer value %j as unset", (value) => {
    const required = createInputWrapper({ props: { required: true, aria: { "aria-required": value } } });
    const optional = createInputWrapper({ props: { aria: { "aria-required": value } } });

    expect(required.get("input").attributes("aria-required")).toBe("true");
    expect(optional.get("input").attributes("aria-required")).toBeUndefined();
  });
});

describe("VcInput number keys", () => {
  it.each([
    { key: "e", blocked: true },
    { key: "5", blocked: false },
    { key: "a", ctrlKey: true, blocked: false },
    { key: "a", metaKey: true, blocked: false },
  ])("handles $key (ctrl: $ctrlKey, meta: $metaKey), blocked: $blocked", ({ blocked, ...init }) => {
    const input = mount(VcInput, { props: { type: "number" }, global: { stubs } }).get("input");
    const event = new KeyboardEvent("keydown", { ...init, cancelable: true });

    input.element.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(blocked);
  });
});

describe("VcInput clearable", () => {
  it("gives the clear button an accessible name", () => {
    const wrapper = createInputWrapper({ props: { modelValue: "value", clearable: true } });
    expect(wrapper.find(".vc-input__clear").attributes("aria-label")).toBeTruthy();
  });

  it("names the clear button with clearButtonAriaLabel when one is given", () => {
    const wrapper = createInputWrapper({
      props: { modelValue: "value", clearable: true, clearButtonAriaLabel: "Clear: Start date" },
    });
    expect(wrapper.find(".vc-input__clear").attributes("aria-label")).toBe("Clear: Start date");
  });

  it("falls back to the default name for an empty clearButtonAriaLabel", () => {
    const wrapper = createInputWrapper({ props: { modelValue: "value", clearable: true, clearButtonAriaLabel: "" } });
    // The shared test `$t` mock appends its (here empty) arguments after a space.
    expect(wrapper.find(".vc-input__clear").attributes("aria-label")?.trim()).toBe("ui_kit.buttons.clear");
  });
});

describe("VcInput seamless", () => {
  it("renders without the seamless modifier class by default", () => {
    const wrapper = createInputWrapper({ props: { modelValue: "" } });
    expect(wrapper.classes()).not.toContain("vc-input--seamless");
  });

  it("adds vc-input--seamless when seamless is true", () => {
    const wrapper = createInputWrapper({ props: { modelValue: "", seamless: true } });
    expect(wrapper.classes()).toContain("vc-input--seamless");
  });
});

describe("VcDateInput passthrough props", () => {
  it("forwards hideDetails to VcInput", () => {
    const wrapper = createDateInputWrapper({ props: { modelValue: "", hideDetails: true } });
    expect(wrapper.findComponent({ name: "VcInputDetails" }).exists()).toBe(false);
  });

  it("forwards clearButtonAriaLabel to VcInput", () => {
    const wrapper = createDateInputWrapper({ props: { modelValue: "", clearButtonAriaLabel: "Clear: Start date" } });
    expect(wrapper.findComponent({ name: "VcInput" }).props("clearButtonAriaLabel")).toBe("Clear: Start date");
  });

  it("forwards seamless to VcInput", () => {
    const wrapper = createDateInputWrapper({ props: { modelValue: "", seamless: true } });
    expect(wrapper.findComponent({ name: "VcInput" }).classes()).toContain("vc-input--seamless");
  });
});
