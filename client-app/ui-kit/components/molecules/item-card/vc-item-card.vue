<template>
  <div class="vc-item-card" :class="{ 'vc-item-card--link': isLink(), 'vc-item-card--disabled': disabled }">
    <div class="vc-item-card__head">
      <div
        v-if="hasSlotContent($slots.prepend?.())"
        ref="customPrepend"
        class="vc-item-card__prepend"
        data-test-id="item-card-prepend"
      >
        <slot name="prepend" />
      </div>

      <div v-else-if="initials" class="vc-item-card__initials" aria-hidden="true">{{ initials }}</div>

      <div
        v-if="hasCustomTitle()"
        ref="customTitle"
        class="vc-item-card__custom-title"
        data-test-id="item-card-custom-title"
      >
        <slot name="title" />
      </div>

      <component :is="linkTag" v-else v-bind="linkAttrs" class="vc-item-card__title">{{ title }}</component>

      <div v-if="hasSlotContent($slots.actions?.())" class="vc-item-card__actions" data-test-id="item-card-actions">
        <slot name="actions" />
      </div>
    </div>

    <div v-if="hasDescription() || hasValue()" class="vc-item-card__context" data-test-id="item-card-context">
      <div v-if="hasDescription()" class="vc-item-card__description">
        <slot name="description">{{ description }}</slot>
      </div>

      <div v-if="hasValue()" class="vc-item-card__value">
        <slot name="value">{{ value }}</slot>
      </div>
    </div>

    <div v-if="hasSlotContent($slots.default?.())" class="vc-item-card__content" data-test-id="item-card-content">
      <slot />
    </div>

    <div
      v-if="shownMeta.length || hasSlotContent($slots.status?.())"
      class="vc-item-card__footer"
      data-test-id="item-card-footer"
    >
      <div v-if="shownMeta.length" class="vc-item-card__meta">
        <span v-for="(item, index) in shownMeta" :key="index" class="vc-item-card__meta-item">
          <VcIcon v-if="item.icon" class="vc-item-card__meta-icon" :name="item.icon" />

          <span class="vc-item-card__meta-text">
            <span v-if="item.hiddenLabel" class="vc-item-card__meta-label">{{ item.hiddenLabel }}</span>
            {{ item.text }}
          </span>
        </span>
      </div>

      <div v-if="hasSlotContent($slots.status?.())" class="vc-item-card__status">
        <slot name="status" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUpdated, useTemplateRef } from "vue";
import { createWarnOnce, getLinkRel, hasSlotContent } from "@/ui-kit/utilities";
import type { RouteLocationRaw } from "vue-router";
import VcIcon from "@/ui-kit/components/atoms/icon/vc-icon.vue";

interface IProps {
  /** The item's name or number; a long one wraps. Needed unless `#title` is filled; `0` is shown. */
  title?: string | number;
  /** Makes the whole card a link to a route; its accessible name is the title. Wins over `externalLink`. */
  to?: RouteLocationRaw;
  /** Makes the whole card a plain `<a href>` link; its accessible name is the title. */
  externalLink?: string;
  /** Applies to `to` and `externalLink`; `_blank` adds `rel="noopener noreferrer"`. */
  target?: "_self" | "_blank";
  /** The second line: a date, an email, an address. */
  description?: string;
  /** The headline number: a total, an amount of points. `0` is shown. */
  value?: string | number;
  /** Icon and text pairs in the footer. They, and a long text in one, wrap as needed; one without text is left out. */
  meta?: VcItemCardMetaType[];
  /** Ready text of one or two letters; the card does not derive it from a name. */
  initials?: string;
  /**
   * Dims the card and drops its link. Controls in the slots are yours to disable. The dimming is visual only: give the
   * reason as text too, for example in `#status`.
   */
  disabled?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
  meta: () => [],
});

const slots = defineSlots<{
  /** Leading element: an image, an unread dot. Replaces `initials`. In a linked card this lies under the link: no controls or tooltips here. */
  prepend?: () => unknown;
  /** Replaces the title and its link. */
  title?: () => unknown;
  /** The item's controls, such as `VcActionMenu`. They lie above the card's link, so they work in a linked card. */
  actions?: () => unknown;
  /** Replaces the `description` text. In a linked card this lies under the link: no controls or tooltips here. */
  description?: () => unknown;
  /** Replaces the `value` text. In a linked card this lies under the link: no controls or tooltips here. */
  value?: () => unknown;
  /** Free content above the footer. It lies above the card's link, so controls work here. */
  default?: () => unknown;
  /** Chips at the end of the footer. In a linked card this lies under the link: no controls or tooltips here. */
  status?: () => unknown;
}>();

const customPrepend = useTemplateRef<HTMLElement>("customPrepend");
const customTitle = useTemplateRef<HTMLElement>("customTitle");
const warnOnce = createWarnOnce();

const shownMeta = computed(() => props.meta.filter((item) => item.text));

const linkTag = computed(() => {
  if (props.disabled) {
    return "span";
  }

  if (props.to) {
    return "router-link";
  }

  return props.externalLink ? "a" : "span";
});

const linkAttrs = computed(() => {
  if (linkTag.value === "span") {
    return {};
  }

  return {
    ...(linkTag.value === "router-link" ? { to: props.to } : { href: props.externalLink }),
    target: props.target,
    rel: getLinkRel(props.target),
  };
});

function isFilled(value?: string | number): boolean {
  return value != null && value !== "";
}

// `slots` is not reactive, so what reads it is a function, not a computed.
function hasCustomTitle(): boolean {
  return hasSlotContent(slots.title?.());
}

function isLink(): boolean {
  return linkTag.value !== "span" && !hasCustomTitle();
}

function hasDescription(): boolean {
  return !!props.description || hasSlotContent(slots.description?.());
}

function hasValue(): boolean {
  return isFilled(props.value) || hasSlotContent(slots.value?.());
}

function warnAboutUsage(): void {
  const hasLink = !!props.to || !!props.externalLink;

  if (!customTitle.value && !isFilled(props.title)) {
    warnOnce("[VcItemCard] The card has no title: set `title` or fill `#title`.");
  }

  if (customTitle.value && hasLink) {
    warnOnce("[VcItemCard] `#title` replaces the title's link, so `to` and `externalLink` do nothing.");
  }

  if (props.to && props.externalLink) {
    warnOnce("[VcItemCard] `to` and `externalLink` are both set: `to` wins.");
  }

  if (customPrepend.value && props.initials) {
    warnOnce("[VcItemCard] `#prepend` replaces `initials`: set one of them.");
  }
}

if (import.meta.env.DEV) {
  onMounted(warnAboutUsage);
  onUpdated(warnAboutUsage);
}
</script>

<style lang="scss" src="./vc-item-card.scss"></style>
