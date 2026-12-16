<template>
  <router-link v-slot="{ href, navigate, isActive, isExactActive }" :to="toValue" custom>
    <component
      :is="isLink ? 'a' : 'button'"
      :href="getHrefValue(href)"
      :aria-label="getCountAriaLabel(link.title, count)"
      class="mobile-menu-link"
      :class="[`mobile-menu-link--size--${size}`, $attrs.class]"
      @click.prevent="click(navigate)"
    >
      <slot name="icon" v-bind="{ isActive, isExactActive }">
        <VcIcon
          v-if="link.icon"
          :name="link.icon"
          class="mobile-menu-link__icon"
          :class="{ 'mobile-menu-link__icon--active': isLink && isHighlighted(isActive, isExactActive) }"
        />
      </slot>

      <span
        class="mobile-menu-link__label"
        :class="{
          'mobile-menu-link__label--active': isLink && !isExternalLink && isHighlighted(isActive, isExactActive),
        }"
      >
        <slot v-bind="{ isActive, isExactActive, formattedText: formatTextFunction(link.title) }" />
      </span>

      <HeaderBadge :count="count" variant="soft" color="neutral" />

      <VcIcon v-if="isParent" class="mobile-menu-link__chevron" name="chevron-right" />
    </component>
  </router-link>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { getLinkAttr, isMenuLinkActive } from "@/core/utilities";
import { useHeaderCountLabel } from "@/shared/layout/composables/useHeaderCountLabel";
import type { ExtendedMenuLinkType } from "@/core/types";
import type { NavigationFailure } from "vue-router";
import HeaderBadge from "@/shared/layout/components/header-badge/header-badge.vue";

interface IEmits {
  (event: "select"): void;
  (event: "close"): void;
}

interface IProps {
  link: ExtendedMenuLinkType;
  count?: number;
  formatTextFunction?: (text: string | undefined) => string;
  /** `lg`: the large row of the main menu's outline; `md`: the regular row. */
  size?: "md" | "lg";
}

const emit = defineEmits<IEmits>();
const props = withDefaults(defineProps<IProps>(), {
  count: 0,
  formatTextFunction: (text: string | undefined) => text ?? "",
  size: "md",
});

const route = useRoute();
const { getCountAriaLabel } = useHeaderCountLabel();

const isParent = computed<boolean>(() => !!props.link.children?.length);
const isLink = computed<boolean>(() => !!props.link.route || !!props.link.isCatalogItem);

// The same rule as the account rail.
function isHighlighted(isActive: boolean, isExactActive: boolean): boolean {
  return isMenuLinkActive(props.link, route, isActive || isExactActive);
}

function click(navigate: () => Promise<void | NavigationFailure>) {
  if (isParent.value) {
    emit("select");
  } else {
    if (isExternalLink.value) {
      window.open(props.link.route as string, "_blank", "noopener,noreferrer");
    } else {
      void navigate();
    }
    emit("close");
  }
}

const isExternalLink = computed(() => {
  return isLink.value && "externalLink" in getLinkAttr(props.link.route);
});

function getHrefValue(href?: string) {
  if (isExternalLink.value) {
    return props.link.route;
  }
  return href;
}

const toValue = computed(() => {
  if (isExternalLink.value) {
    return "";
  }
  return props.link.route ?? "#";
});
</script>

<style lang="scss">
.mobile-menu-link {
  // A parent's spacing for its rows: the menu's guest rows take more air than the others.
  --padding-block: var(--mobile-menu-link-padding-block, theme("spacing.1"));

  @apply flex min-h-9 w-full items-center gap-x-3.5 py-[--padding-block] text-start tracking-[0.01em];

  &--size {
    // The line height after the size, which sets its own.
    &--md {
      @apply text-lg leading-tight;
    }

    &--lg {
      @apply text-2xl font-bold leading-tight;
    }
  }

  &__icon {
    // The size as a token, not the icon's prop, so a design can set its own.
    --vc-icon-size: 2rem;
    --vc-icon-color: var(--mobile-menu-icon-color);

    &--active {
      --vc-icon-color: var(--mobile-menu-icon-active-color);
    }
  }

  // On the label too: a parent's `text-*` utility on the root would set the root's line height.
  &__label {
    @apply line-clamp-3 break-words leading-tight text-[--mobile-menu-link-color];

    &--active {
      @apply text-[--mobile-menu-link-active-color];
    }
  }

  &__chevron {
    --vc-icon-color: var(--mobile-menu-navigation-color);

    @apply ms-auto;
  }
}
</style>
