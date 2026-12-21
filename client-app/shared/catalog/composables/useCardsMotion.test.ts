import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, onBeforeUpdate, ref } from "vue";
import { useCardsMotion } from "./useCardsMotion";
import type { PropType } from "vue";

const COLUMNS = 3;
const CARD_SIZE = 100;

// jsdom has no layout and no Web Animations: a card's box follows its place among its siblings in rows of three,
// scrolled by `scroll`, and animate is a spy.
let scroll = 0;
// Where the page is scrolled to as the listing renders next.
let scrollOnRender: number | undefined;

const Listing = defineComponent({
  props: {
    keys: { type: Array as PropType<string[]>, required: true },
    layout: { type: String, default: "grid" },
  },

  setup(props) {
    const list = ref<HTMLElement>();
    const { setCard, layout } = useCardsMotion(
      () => props.keys,
      () => props.layout,
      list,
    );

    onBeforeUpdate(() => {
      scroll = scrollOnRender ?? scroll;
    });

    return () =>
      h(
        "div",
        { ref: list, "data-layout": layout.value },
        props.keys.map((key) => h("div", { key, "data-key": key, ref: (el) => setCard(key, el) })),
      );
  },
});

function stubLayout() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
    const left = (index % COLUMNS) * CARD_SIZE;
    const top = Math.floor(index / COLUMNS) * CARD_SIZE - scroll;

    return {
      left,
      top,
      right: left + CARD_SIZE,
      bottom: top + CARD_SIZE,
      width: CARD_SIZE,
      height: CARD_SIZE,
    } as DOMRect;
  });
  vi.spyOn(window, "scrollY", "get").mockImplementation(() => scroll);

  const animate = vi.fn(() => ({ cancel: vi.fn() }) as unknown as Animation);
  Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true });

  return animate;
}

function animatedKeys(animate: ReturnType<typeof stubLayout>): string[] {
  return animate.mock.contexts.map((el) => (el as HTMLElement).dataset.key ?? "");
}

function callOf(animate: ReturnType<typeof stubLayout>, key: string): [Keyframe[], KeyframeAnimationOptions] {
  const index = animatedKeys(animate).indexOf(key);

  return animate.mock.calls[index] as unknown as [Keyframe[], KeyframeAnimationOptions];
}

function keyframesOf(animate: ReturnType<typeof stubLayout>, key: string): Keyframe[] {
  return callOf(animate, key)[0];
}

function delaysOf(animate: ReturnType<typeof stubLayout>): number[] {
  return animate.mock.calls.map((call) => (call as unknown as [Keyframe[], KeyframeAnimationOptions])[1].delay ?? 0);
}

function mountListing(keys: string[]) {
  return mount(Listing, { props: { keys } });
}

async function rerender(wrapper: ReturnType<typeof mountListing>, props: { keys?: string[]; layout?: string }) {
  await wrapper.setProps(props);
  await nextTick();
}

// Asks for a new layout and plays the list's fade out to its end; what moves after it is left on the spy.
async function switchLayout(wrapper: ReturnType<typeof mountListing>, animate: ReturnType<typeof stubLayout>) {
  await rerender(wrapper, { layout: "list" });
  const fade = animate.mock.results[0].value as { onfinish: () => void };

  animate.mockClear();
  fade.onfinish();
  await nextTick();
}

const RISE = [
  { opacity: 0, transform: "translateY(0.875rem)", filter: "blur(6px)" },
  { opacity: 1, transform: "none", filter: "none" },
];

enableAutoUnmount(afterEach);

beforeEach(() => {
  scroll = 0;
  scrollOnRender = undefined;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

describe("useCardsMotion", () => {
  it("slides a card that stays from its old place to its new one", async () => {
    const animate = stubLayout();
    const wrapper = mountListing(["a", "b", "c", "d"]);

    await rerender(wrapper, { keys: ["d", "a", "b", "c"] });

    expect(animatedKeys(animate).sort((a, b) => a.localeCompare(b))).toEqual(["a", "b", "c", "d"]);
    expect(keyframesOf(animate, "d")).toEqual([{ transform: "translate(0px, 100px)" }, { transform: "none" }]);
    expect(keyframesOf(animate, "a")).toEqual([{ transform: "translate(-100px, 0px)" }, { transform: "none" }]);
    expect(keyframesOf(animate, "c")).toEqual([{ transform: "translate(200px, -100px)" }, { transform: "none" }]);
  });

  it("raises a card that arrives and leaves the cards that stay in place still", async () => {
    const animate = stubLayout();
    const wrapper = mountListing(["a", "b"]);

    await rerender(wrapper, { keys: ["a", "b", "c", "d"] });

    expect(animatedKeys(animate)).toEqual(["c", "d"]);
    expect(keyframesOf(animate, "c")).toEqual(RISE);
    // The second card rises after the first, both held at their first frame until their turn.
    expect(delaysOf(animate)).toEqual([0, 40]);
    expect(callOf(animate, "d")[1].fill).toBe("backwards");
  });

  it("shows the first cards of a list that had none as they are", async () => {
    const animate = stubLayout();
    const wrapper = mountListing([]);

    await rerender(wrapper, { keys: ["a", "b"] });

    expect(animate).not.toHaveBeenCalled();
  });

  it("raises every card on the screen when the layout changes", async () => {
    const animate = stubLayout();
    const keys = Array.from({ length: 30 }, (_, index) => `card-${index}`);
    const wrapper = mountListing(keys);

    await switchLayout(wrapper, animate);

    // Rows of 100px on a 768px window: eight rows, 24 cards, are on it.
    expect(animatedKeys(animate)).toEqual(keys.slice(0, 24));
    expect(keyframesOf(animate, "card-0")).toEqual(RISE);
    // 40ms after one another, the 13th card and the rest at 480ms.
    expect(delaysOf(animate)).toEqual(Array.from({ length: 24 }, (_, index) => Math.min(index * 40, 480)));
  });

  it("raises the cards in the listing's order after a sort", async () => {
    const animate = stubLayout();
    const wrapper = mountListing(["a", "b", "c"]);

    await rerender(wrapper, { keys: ["c", "b", "a"] });
    animate.mockClear();
    await switchLayout(wrapper, animate);

    expect(animatedKeys(animate)).toEqual(["c", "b", "a"]);
  });

  it("fades the list out of the old layout before the cards take the new one", async () => {
    const animate = stubLayout();
    const wrapper = mountListing(["a", "b"]);

    await rerender(wrapper, { layout: "list" });

    expect(animate.mock.contexts).toEqual([wrapper.element]);
    expect(animate.mock.calls[0]).toEqual([
      [
        { opacity: 1, filter: "none" },
        { opacity: 0, filter: "blur(6px)" },
      ],
      expect.objectContaining({ duration: 130, fill: "forwards" }),
    ]);
    expect(wrapper.attributes("data-layout")).toBe("grid");

    const fade = animate.mock.results[0].value as { onfinish: () => void; cancel: () => void };
    fade.onfinish();
    await nextTick();

    expect(wrapper.attributes("data-layout")).toBe("list");
    expect(fade.cancel).toHaveBeenCalled();
  });

  it("leaves a card that moves off the screen all along where it lands", async () => {
    const animate = stubLayout();
    const keys = Array.from({ length: 30 }, (_, index) => `card-${index}`);
    const wrapper = mountListing(keys);

    await rerender(wrapper, { keys: [...keys.slice(0, 28), "card-29", "card-28"] });

    expect(animate).not.toHaveBeenCalled();
  });

  it("shows a card that arrives off the screen as it is", async () => {
    const animate = stubLayout();
    const keys = Array.from({ length: 30 }, (_, index) => `card-${index}`);
    const wrapper = mountListing(keys);

    await rerender(wrapper, { keys: [...keys, "card-30"] });

    expect(animate).not.toHaveBeenCalled();
  });

  it("takes no scroll between two renders for a move", async () => {
    const animate = stubLayout();
    const wrapper = mountListing(["a", "b"]);

    scrollOnRender = 50;
    await rerender(wrapper, { keys: ["a", "b"] });

    expect(animate).not.toHaveBeenCalled();
  });

  it("stops the running moves before the next ones start", async () => {
    const animate = stubLayout();
    const wrapper = mountListing(["a", "b"]);

    await rerender(wrapper, { keys: ["b", "a"] });
    const running = animate.mock.results.map(({ value }) => value as { cancel: () => void });
    await rerender(wrapper, { keys: ["a", "b"] });

    expect(running).toHaveLength(2);
    running.forEach(({ cancel }) => expect(cancel).toHaveBeenCalledOnce());
  });

  it("moves nothing for a user who prefers reduced motion", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    const animate = stubLayout();
    const wrapper = mountListing(["a", "b"]);

    await rerender(wrapper, { keys: ["b", "a", "c"] });
    await rerender(wrapper, { layout: "list" });

    expect(animate).not.toHaveBeenCalled();
    expect(wrapper.attributes("data-layout")).toBe("list");
  });
});
