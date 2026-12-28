<template>
  <div class="slider-block" :data-component-id="componentId" :class="wrapperClasses">
    <div class="slider-block__container">
      <div v-if="title" class="slider-block__title">
        {{ title }}
      </div>

      <div v-if="subtitle" class="slider-block__subtitle">{{ subtitle }}</div>

      <div class="slider-block__body">
        <Swiper
          :slides-per-view="1"
          :space-between="1"
          class="slider-block__swiper"
          :modules="modules"
          :navigation="navigationOptions"
        >
          <SwiperSlide v-for="(item, index) in slides" :key="index" class="slider-block__slide">
            <component :is="getLinkTag(item)" class="slider-block__image-wrap" v-bind="getLinkAttr(item)">
              <VcImage
                :src="item.image"
                :aria-label="item.title ?? $t('common.labels.slider_image')"
                :lazy="index > 0"
                class="slider-block__image"
              />
            </component>

            <div
              v-if="item.title"
              class="slider-block__slide-title"
              v-bind="getPreviewFieldAttrs(`slides.${index}.title`)"
            >
              {{ item.title }}
            </div>

            <div
              v-if="item.text"
              class="slider-block__slide-text"
              v-bind="getPreviewFieldAttrs(`slides.${index}.text`)"
            >
              {{ item.text }}
            </div>
          </SwiperSlide>
        </Swiper>

        <div class="slider-block__navigation">
          <div class="slider-block__btn slider-block__btn--prev">
            <VcIcon class="slider-block__prev-icon" name="chevron-left" />
          </div>

          <div class="slider-block__btn slider-block__btn--next">
            <VcIcon class="slider-block__next-icon" name="chevron-right" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Navigation } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/vue";
import { computed, getCurrentInstance } from "vue";
import { toSafeLinkUrl } from "@/core/utilities/common";
import { useBreakpoints } from "@/ui-kit/composables";
import { BREAKPOINTS } from "@/ui-kit/constants";
import { getPreviewFieldAttrs } from "../sections";

// synced with Page builder module config/schemas/sections/slider.json and builder.io builderIOComponents
type SlideHeightType = "small" | "medium" | "large" | "auto";

type SlideType = {
  image: string;
  text?: string;
  title?: string;
  url?: string;
};

interface IProps {
  height?: SlideHeightType;
  background?: string;
  slides?: SlideType[];
  title?: string;
  subtitle?: string;
  isTransparent?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
  height: "auto",
  background: "bg-neutral-100",
});

const breakpoints = useBreakpoints(BREAKPOINTS);

type FixedHeightsType = { [K in Exclude<SlideHeightType, "auto">]: { [V in BreakpointsType]: number } };

const FIXED_HEIGHTS: FixedHeightsType = {
  small: { xs: 250, sm: 250, md: 400, lg: 400, xl: 450, "2xl": 450 },
  medium: { xs: 300, sm: 300, md: 450, lg: 450, xl: 500, "2xl": 500 },
  large: { xs: 350, sm: 350, md: 500, lg: 500, xl: 550, "2xl": 550 },
};

const imageHeight = computed(() => {
  const currentBreakpoint = breakpoints.current().value.at(-1) || "xs";

  return props.height === "auto" ? "auto" : `${FIXED_HEIGHTS[props.height][currentBreakpoint]}px`;
});

const componentId = computed(() => {
  return getCurrentInstance()?.uid;
});

const navigationOptions = computed(() => {
  return {
    prevEl: `[data-component-id="${componentId.value}"] .slider-block__btn--prev`,
    nextEl: `[data-component-id="${componentId.value}"] .slider-block__btn--next`,
    lockClass: "slider-block__btn--lock",
    hiddenClass: "slider-block__btn--hidden",
    disabledClass: "slider-block__btn--disabled",
  };
});

const modules = [Navigation];

const wrapperClasses = computed(() => {
  return {
    [props.background]: !props.isTransparent,
    "print:bg-transparent": !props.isTransparent,
    "slider-block--with-heading": props.title || props.subtitle,
  };
});

function getSafeUrl(item: SlideType): string | undefined {
  return toSafeLinkUrl(item.url);
}

function getLinkTag(item: SlideType) {
  const url = getSafeUrl(item);

  if (!url) {
    return "div";
  }

  // eslint-disable-next-line sonarjs/null-dereference -- false positive: `url` is checked above
  return url.startsWith("/") ? "router-link" : "a";
}

function getLinkAttr(item: SlideType) {
  const url = getSafeUrl(item);

  if (!url) {
    return {};
  }
  // eslint-disable-next-line sonarjs/null-dereference -- false positive: `url` is checked above
  if (url.startsWith("/")) {
    return { to: url, title: item.title };
  } else {
    return { href: url, title: item.title, target: "_blank", rel: "noopener noreferrer" };
  }
}
</script>

<style lang="scss">
.slider-block {
  &--with-heading {
    @apply py-10;

    @media (width >= theme("screens.lg")) {
      @apply py-24;
    }

    @media print {
      @apply py-4;
    }
  }

  // The background is a class name that comes from page builder content.
  &.bg-neutral-800 {
    @apply text-additional-50;

    // The background does not print.
    @media print {
      @apply text-neutral-950;
    }
  }

  &__container {
    @apply relative mx-auto w-full max-w-screen-xl px-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }

    @media print {
      @apply px-0;
    }
  }

  &__title {
    @apply mb-6 text-center text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-5xl;
    }
  }

  &__subtitle {
    @apply mb-7 text-center text-base;
  }

  &__body {
    @apply relative;
  }

  &__swiper {
    @apply w-full;

    // Swiper keeps the slide widths and the offset it measured on screen as inline styles,
    // so on paper the banner would shift and lose its edge.
    @media print {
      .swiper-wrapper {
        @apply contents;
      }
    }
  }

  &__slide {
    @apply text-center;

    @media print {
      @apply max-w-full;

      &:not(.swiper-slide-active) {
        @apply hidden;
      }
    }
  }

  &__image-wrap {
    height: v-bind(imageHeight);

    // On paper the banner is a band at the top of the sheet, not a full page.
    @media print {
      @apply block max-h-48 overflow-hidden;
    }
  }

  &__image {
    --vc-image-object-fit: cover;
    --vc-image-object-position: left;

    @apply size-full;

    // The band shows the middle of the picture, not its top.
    @media print {
      @apply max-h-48;
    }
  }

  &__slide-title {
    @apply my-3 text-2xl font-bold uppercase;
  }

  &__slide-text {
    @apply text-sm;
  }

  // Physical sides: the chevrons point left and right whatever the direction.
  &__btn {
    @apply absolute top-1/2 z-10 flex -translate-y-1/2 cursor-pointer items-center justify-center text-primary;

    @media print {
      @apply hidden;
    }

    &--prev {
      @apply -left-5;

      @media (width >= theme("screens.md")) {
        @apply -left-10;
      }
    }

    &--next {
      @apply -right-5;

      @media (width >= theme("screens.md")) {
        @apply -right-10;
      }
    }

    &--disabled {
      @apply pointer-events-none cursor-auto opacity-30;
    }

    &--lock {
      @apply hidden;
    }
  }

  &__prev-icon {
    @apply -ml-px;
  }

  &__next-icon {
    @apply -mr-px;
  }
}
</style>
