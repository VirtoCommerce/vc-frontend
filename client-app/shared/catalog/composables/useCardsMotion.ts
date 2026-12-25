import { usePreferredReducedMotion } from "@vueuse/core";
import { computed, nextTick, onScopeDispose, shallowRef, toValue, watch } from "vue";
import type { ComponentPublicInstance, MaybeRefOrGetter } from "vue";

// The design's card entrance, its duration and curve the slide's too: 420ms on a fast-out curve, each rising card 40ms
// after the one before it, up to 480ms. A new layout first fades the old one out in 130ms.
const DURATION_MS = 420;
const FADE_MS = 130;
const EASING = "cubic-bezier(0.22, 0.9, 0.28, 1)";
const RISE_OFFSET = "0.875rem";
const RISE_BLUR = "6px";
const STAGGER_MS = 40;
const MAX_DELAY_MS = 480;

type PointType = { x: number; y: number };
type PlaceType = PointType & { isOnScreen: boolean };

/**
 * Moves a listing's cards instead of letting them jump. When the cards change, a card that stays slides from its old
 * place to its new one (FLIP) and a card that arrives rises into place; when the layout changes, the list fades out of
 * the old one, then every card on screen rises into the new one, one after another in the listing's order. The first
 * cards of a list that had none (after the skeletons) appear
 * as they are, and nothing moves for a user who prefers reduced motion.
 *
 * Web Animations rather than transition classes: they run over whatever transition a design gives the card's root,
 * and a card that leaves needs no positioning to get out of the way.
 *
 * @param keys - The cards' keys, in order: the same key is the same card.
 * @param layout - What lays the cards out (the view mode) as asked for.
 * @param list - The element that holds the cards: it fades out of the old layout.
 * @returns `setCard` for each card's function ref (`:ref="(card) => setCard(item.id, card)"`), and `layout`, the one
 * to draw the cards in: it follows the asked-for layout once the old one has faded.
 */
export function useCardsMotion<T>(
  keys: MaybeRefOrGetter<readonly string[]>,
  layout: MaybeRefOrGetter<T>,
  list: MaybeRefOrGetter<HTMLElement | null | undefined>,
) {
  const reducedMotion = usePreferredReducedMotion();
  const cards = new Map<string, HTMLElement>();
  const shownLayout = shallowRef(toValue(layout));
  let animations: Animation[] = [];
  let fade: Animation | undefined;

  function setCard(key: string, card: Element | ComponentPublicInstance | null): void {
    const el: unknown = card instanceof Element ? card : card?.$el;

    if (el instanceof HTMLElement) {
      cards.set(key, el);
    } else {
      cards.delete(key);
    }
  }

  // Page coordinates: a scroll between two renders is no move of a card.
  function getPoint(el: HTMLElement): PointType {
    const { left, top } = el.getBoundingClientRect();
    return { x: left + window.scrollX, y: top + window.scrollY };
  }

  function isOnScreen(el: HTMLElement): boolean {
    const { top, bottom } = el.getBoundingClientRect();
    return bottom > 0 && top < window.innerHeight;
  }

  function stop(): void {
    animations.forEach((animation) => animation.cancel());
    animations = [];
  }

  function endFade(): void {
    fade?.cancel();
    fade = undefined;
  }

  function play(el: HTMLElement, keyframes: Keyframe[], delay = 0): void {
    // A card waiting for its turn is held at the first frame.
    animations.push(el.animate(keyframes, { duration: DURATION_MS, easing: EASING, delay, fill: "backwards" }));
  }

  function rise(el: HTMLElement, turn: number): void {
    play(
      el,
      [
        { opacity: 0, transform: `translateY(${RISE_OFFSET})`, filter: `blur(${RISE_BLUR})` },
        { opacity: 1, transform: "none", filter: "none" },
      ],
      Math.min(turn * STAGGER_MS, MAX_DELAY_MS),
    );
  }

  function slide(el: HTMLElement, from: PointType): void {
    const to = getPoint(el);
    const dx = from.x - to.x;
    const dy = from.y - to.y;

    if (dx || dy) {
      play(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }]);
    }
  }

  // Each card in the listing's order, the order it is drawn in.
  function forEachCard(order: readonly string[], callback: (el: HTMLElement, key: string) => void): void {
    order.forEach((key) => {
      const el = cards.get(key);

      if (el) {
        callback(el, key);
      }
    });
  }

  watch(
    () => toValue(keys),
    async (order) => {
      if (reducedMotion.value === "reduce" || !cards.size) {
        return;
      }

      // Where each card is drawn now, a running move included, so a new move starts there.
      const before = new Map<string, PlaceType>(
        Array.from(cards, ([key, el]) => [key, { ...getPoint(el), isOnScreen: isOnScreen(el) }]),
      );

      await nextTick();
      stop();

      // Only what the user sees moves: a card on the screen before or after the change, and a new card on it.
      let turn = 0;
      forEachCard(order, (el, key) => {
        const from = before.get(key);

        if (from && (from.isOnScreen || isOnScreen(el))) {
          slide(el, from);
        } else if (!from && isOnScreen(el)) {
          rise(el, turn++);
        }
      });
    },
    { flush: "pre" },
  );

  watch(
    () => toValue(layout),
    (asked) => {
      endFade();
      const el = toValue(list);

      if (asked === shownLayout.value || reducedMotion.value === "reduce" || !el || !cards.size) {
        shownLayout.value = asked;
        return;
      }

      fade = el.animate(
        [
          { opacity: 1, filter: "none" },
          { opacity: 0, filter: `blur(${RISE_BLUR})` },
        ],
        { duration: FADE_MS, easing: EASING, fill: "forwards" },
      );
      fade.onfinish = () => {
        shownLayout.value = asked;
      };
    },
  );

  // The list is drawn in the new layout: it shows again, and its cards rise into it.
  watch(
    shownLayout,
    () => {
      endFade();

      if (reducedMotion.value === "reduce") {
        return;
      }

      stop();
      let turn = 0;
      forEachCard(toValue(keys), (el) => {
        if (isOnScreen(el)) {
          rise(el, turn++);
        }
      });
    },
    { flush: "post" },
  );

  onScopeDispose(() => {
    stop();
    endFade();
  });

  return { setCard, layout: computed(() => shownLayout.value) };
}
