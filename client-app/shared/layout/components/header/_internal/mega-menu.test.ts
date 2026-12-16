import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { ref } from "vue";
import { VcPopover } from "@/ui-kit/components/molecules";
import MegaMenu from "./mega-menu.vue";

vi.mock("vue-router", () => ({ useRoute: () => ({}) }));
vi.mock("@/core/composables", () => ({
  useNavigations: () => ({
    catalogMenuItems: ref([]),
    fetchPinnedLinks: vi.fn(),
    pinnedLinks: ref([]),
    markLinkTree: () => undefined,
  }),
}));
vi.mock("@/core/utilities", () => ({ categoryToExtendedMenuLink: () => undefined }));
vi.mock("@/shared/catalog", () => ({
  useCategory: () => ({ category: ref(), fetchCategory: vi.fn(), loading: ref(false) }),
}));
vi.mock("./subcategories.vue", () => ({
  default: { template: `<button type="button" class="test-item">Category</button>` },
}));

// A failed assertion skips a trailing unmount(), and these suites read document.activeElement.
enableAutoUnmount(afterEach);

describe("MegaMenu", () => {
  it.each([true, false])("takes the stuck modifier from the header (stuck: %s)", (stuck) => {
    const wrapper = mount(MegaMenu, {
      props: { stuck },
      global: { stubs: { VcPopover: true }, mocks: { $t: (key: string) => key } },
    });

    expect(wrapper.classes().includes("mega-menu--stuck")).toBe(stuck);
  });
});

type MenuWrapperType = ReturnType<typeof mountMenu>;

function mountMenu(animations: { finished: Promise<unknown> }[] = []) {
  const wrapper = mount(MegaMenu, {
    props: { stuck: false },
    attachTo: document.body,
    global: { components: { VcPopover }, stubs: { VcIcon: true }, mocks: { $t: (key: string) => key } },
  });

  // jsdom has no Web Animations: the row runs only what a spec hands in, by default nothing.
  Object.assign(wrapper.element, { getAnimations: () => animations });

  return wrapper;
}

function trigger(wrapper: MenuWrapperType) {
  return wrapper.get<HTMLElement>(".mega-menu__button");
}

function panel(wrapper: MenuWrapperType) {
  return wrapper.get<HTMLElement>(".vc-popover__body");
}

async function open(wrapper: MenuWrapperType): Promise<void> {
  await trigger(wrapper).trigger("click");
  await flushPromises();
  expect(trigger(wrapper).attributes("aria-expanded")).toBe("true");
}

async function pin(wrapper: MenuWrapperType): Promise<void> {
  await wrapper.setProps({ stuck: true });
  await flushPromises();
}

function pressArrowDown(wrapper: MenuWrapperType): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true });

  trigger(wrapper).element.dispatchEvent(event);

  return event;
}

describe("MegaMenu: ArrowDown on the trigger", () => {
  it("keeps the page from scrolling while the panel is open", async () => {
    const wrapper = mountMenu();
    await open(wrapper);

    expect(pressArrowDown(wrapper).defaultPrevented).toBe(true);
  });

  it("leaves the page to scroll while the panel is closed", () => {
    expect(pressArrowDown(mountMenu()).defaultPrevented).toBe(false);
  });
});

describe("MegaMenu: the header pins", () => {
  it("closes the open panel", async () => {
    const wrapper = mountMenu();
    await open(wrapper);

    await pin(wrapper);

    expect(trigger(wrapper).attributes("aria-expanded")).toBe("false");
    expect(panel(wrapper).element.style.display).toBe("none");
  });

  it("lets the panel open again while the header stays pinned", async () => {
    const wrapper = mountMenu();
    await open(wrapper);
    await pin(wrapper);

    await open(wrapper);

    expect(panel(wrapper).element.style.display).toBe("block");
  });

  it("hands focus back to the trigger when it was in the panel", async () => {
    const wrapper = mountMenu();
    await open(wrapper);
    wrapper.get<HTMLElement>(".test-item").element.focus();

    await pin(wrapper);

    expect(document.activeElement).toBe(trigger(wrapper).element);
  });

  it("leaves focus alone when it was not in the panel", async () => {
    const wrapper = mountMenu();
    // A click does not move focus in jsdom, as in Safari: it stays on the body.
    await open(wrapper);

    await pin(wrapper);

    expect(document.activeElement).toBe(document.body);
  });

  it("leaves focus on the body when the pinned row hides the trigger", async () => {
    // As soft does: its pinned row folds away, the trigger with it.
    const style = document.head.appendChild(document.createElement("style"));

    style.textContent = ".mega-menu--stuck { visibility: hidden; }";
    onTestFinished(() => style.remove());

    const wrapper = mountMenu();
    await open(wrapper);
    wrapper.get<HTMLElement>(".test-item").element.focus();

    await pin(wrapper);

    expect(document.activeElement).toBe(document.body);
  });

  it("waits for the row's fold, then yields to a focus moved meanwhile", async () => {
    let finishFold!: () => void;
    const fold = new Promise<void>((resolve) => {
      finishFold = resolve;
    });
    const elsewhere = document.body.appendChild(document.createElement("button"));

    onTestFinished(() => elsewhere.remove());

    const wrapper = mountMenu([{ finished: fold }]);
    await open(wrapper);
    wrapper.get<HTMLElement>(".test-item").element.focus();

    await pin(wrapper);

    expect(document.activeElement).toBe(document.body);

    elsewhere.focus();
    finishFold();
    await flushPromises();

    expect(document.activeElement).toBe(elsewhere);
  });
});
