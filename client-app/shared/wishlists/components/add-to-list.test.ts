import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { VcProductActionsButton } from "@/ui-kit/components/molecules";
import AddToList from "./add-to-list.vue";
import type { Product } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({ openModal: vi.fn() }));

vi.mock("vue-i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("vue-i18n")>()),
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("@/shared/account/composables", () => ({ useUser: () => ({ isAuthenticated: ref(true) }) }));

vi.mock("@/shared/broadcast", () => ({
  dataChangedEvent: "dataChanged",
  TabsType: { ALL: "all" },
  useBroadcast: () => ({ emit: vi.fn() }),
}));

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: mocks.openModal }) }));

vi.mock("./add-to-wishlists-modal.vue", () => ({ default: { template: "<div />" } }));

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.openModal.mockClear();
});

function createProduct(): Product {
  return { id: "product-1", inWishlist: false, isConfigurable: false } as Product;
}

function mountButton(product: Product) {
  return mount(AddToList, {
    props: { product },
    global: { components: { VcProductActionsButton }, stubs: { VcIcon: true } },
  });
}

function isPressed(wrapper: ReturnType<typeof mountButton>): boolean {
  return wrapper.get("button").attributes("aria-pressed") === "true";
}

/** Presses the button and closes its modal with the given result. */
async function choose(wrapper: ReturnType<typeof mountButton>, inWishlist: boolean): Promise<void> {
  await wrapper.get("button").trigger("click");
  mocks.openModal.mock.lastCall![0].props.onResult(inWishlist);
  await nextTick();
}

describe("AddToList", () => {
  it("shows the result of either button of a product on both", async () => {
    const product = createProduct();
    const inRow = mountButton(product);
    const inMenu = mountButton(product);

    await choose(inMenu, true);

    expect(isPressed(inMenu)).toBe(true);
    expect(isPressed(inRow)).toBe(true);

    await choose(inRow, false);

    expect(isPressed(inMenu)).toBe(false);
  });

  it("keeps the result when it is mounted again", async () => {
    const product = createProduct();
    const first = mountButton(product);

    await choose(first, true);
    first.unmount();

    expect(isPressed(mountButton(product))).toBe(true);
  });
});
