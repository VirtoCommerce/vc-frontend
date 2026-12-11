<template>
  <router-link
    v-slot="{ isActive, href, navigate }"
    :to="link.route ?? ''"
    custom
    :tabindex="link.route ? 0 : undefined"
  >
    <component
      :is="link.route ? 'a' : 'button'"
      v-bind="$attrs"
      :href="externalUrl ?? href"
      :target="externalUrl ? '_blank' : undefined"
      :rel="externalUrl ? 'noopener noreferrer' : undefined"
      :aria-label="getCountAriaLabel(link.title, count)"
      class="bottom-header-link"
      :class="{
        'bottom-header-link--active': isActive && !!link.route,
        'bottom-header-link--text-only': !link.icon && !$slots.icon,
      }"
      @click="(e: MouseEvent) => (link.route && !externalUrl ? navigate(e) : undefined)"
    >
      <span class="bottom-header-link__icon-box">
        <slot name="icon">
          <VcIcon v-if="link.icon" :name="link.icon" :size="24" class="bottom-header-link__icon" />
        </slot>

        <HeaderBadge :count="count" size="sm" overlay />
      </span>

      <span class="bottom-header-link__label">
        <slot />
      </span>
    </component>
  </router-link>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { getLinkAttr, isSafeLinkUrl } from "@/core/utilities/common";
import { useHeaderCountLabel } from "@/shared/layout/composables/useHeaderCountLabel";
import type { ExtendedMenuLinkType } from "@/core/types";
import HeaderBadge from "@/shared/layout/components/header-badge/header-badge.vue";

interface IProps {
  link: ExtendedMenuLinkType;
  count?: number;
}

defineOptions({
  inheritAttrs: false,
});

const props = withDefaults(defineProps<IProps>(), {
  count: 0,
});

const { getCountAriaLabel } = useHeaderCountLabel();

const externalUrl = computed(() => {
  const { route } = props.link;

  return typeof route === "string" && route && "externalLink" in getLinkAttr(route) && isSafeLinkUrl(route)
    ? route
    : undefined;
});
</script>

<style lang="scss">
.bottom-header-link {
  $active: "";

  --text-color: var(--header-bottom-link-color);

  @apply flex flex-col items-center gap-0.5 px-3 text-xs tracking-wide text-[--text-color];

  &--active {
    $active: &;

    --text-color: var(--header-bottom-link-active-color);
  }

  &:hover:not(#{$active}) {
    --text-color: var(--header-bottom-link-hover-color);
  }

  // On the box, so an icon passed in the `icon` slot takes the colour too.
  &__icon-box {
    --vc-icon-color: theme("colors.primary.500");

    @apply relative;
  }

  &__icon {
    @apply mb-0.5;
  }
}
</style>
