<template>
  <div class="product-skeleton-grid">
    <div class="product-skeleton-grid__media">
      <div class="product-skeleton-grid__image"></div>

      <div class="product-skeleton-grid__actions">
        <div class="product-skeleton-grid__action"></div>

        <div class="product-skeleton-grid__action"></div>
      </div>
    </div>

    <div class="product-skeleton-grid__body">
      <div class="product-skeleton-grid__maker"></div>

      <div class="product-skeleton-grid__title">
        <div class="product-skeleton-grid__line"></div>

        <div class="product-skeleton-grid__line product-skeleton-grid__line--short"></div>
      </div>

      <div class="product-skeleton-grid__properties">
        <div class="product-skeleton-grid__property-name">
          <div class="product-skeleton-grid__bar product-skeleton-grid__bar--two-thirds"></div>
        </div>

        <div class="product-skeleton-grid__property-value">
          <div class="product-skeleton-grid__bar product-skeleton-grid__bar--two-thirds"></div>
        </div>

        <div class="product-skeleton-grid__property-name">
          <div class="product-skeleton-grid__bar product-skeleton-grid__bar--four-fifths"></div>
        </div>

        <div class="product-skeleton-grid__property-value">
          <div class="product-skeleton-grid__bar product-skeleton-grid__bar--half"></div>
        </div>
      </div>
    </div>

    <div class="product-skeleton-grid__pricing">
      <div class="product-skeleton-grid__price-from"></div>

      <div class="product-skeleton-grid__price"></div>
    </div>

    <div class="product-skeleton-grid__add-to-cart">
      <div class="product-skeleton-grid__quantity">
        <div class="product-skeleton-grid__count"></div>
      </div>

      <div class="product-skeleton-grid__button"></div>
    </div>

    <div class="product-skeleton-grid__badges">
      <div class="product-skeleton-grid__badge product-skeleton-grid__badge--stock"></div>

      <div class="product-skeleton-grid__badge product-skeleton-grid__badge--cart"></div>
    </div>
  </div>
</template>

<style lang="scss">
.product-skeleton-grid {
  // Half the theme radius: the corners of the blocks inside the card.
  $inner-radius: "calc(var(--vc-radius)/2)";

  @apply flex w-full flex-col rounded-[var(--vc-radius)] bg-additional-50 p-6 shadow outline outline-1 outline-offset-0 outline-neutral-200;

  &:hover {
    @apply shadow-lg;
  }

  @media (min-width: theme("screens.lg")) {
    @apply px-5 pb-3.5 pt-5;
  }

  &__media {
    @apply relative flex flex-col items-center justify-center pb-[87%];
  }

  &__image {
    @apply absolute top-0 size-full rounded-[#{$inner-radius}] bg-neutral-100;
  }

  &__actions {
    @apply absolute -end-4 -top-4 z-[2] flex flex-col gap-2 rounded-full bg-additional-50 px-2 py-3.5;

    @media (min-width: theme("screens.lg")) {
      @apply -end-3 px-1.5 py-2;
    }
  }

  &__action {
    @apply size-6 rounded-full bg-neutral-100;

    @media (min-width: theme("screens.lg")) {
      @apply size-4;
    }
  }

  &__body {
    @apply flex grow flex-col pt-3;
  }

  &__maker {
    @apply mb-1.5 mt-0.5 h-3 w-1/3 bg-neutral-100;
  }

  &__title {
    @apply my-px flex flex-col gap-2;
  }

  &__line {
    @apply h-5 bg-neutral-100;

    &--short {
      @apply w-2/3;
    }
  }

  &__properties {
    @apply mt-2 grid w-full grid-cols-2 gap-x-2;

    @media (min-width: theme("screens.lg")) {
      @apply grid-cols-[35%_1fr];
    }
  }

  &__property-name {
    @apply pb-px pt-0.5;
  }

  &__property-value {
    @apply flex items-end pb-px ps-1 pt-0.5;
  }

  &__bar {
    @apply h-2.5 bg-neutral-100;

    &--two-thirds {
      @apply w-2/3;
    }

    &--four-fifths {
      @apply w-4/5;
    }

    &--half {
      @apply w-1/2;
    }
  }

  &__pricing {
    @apply my-4 flex items-end gap-2;

    @media (min-width: theme("screens.lg")) {
      @apply my-3;
    }
  }

  &__price-from {
    @apply h-4 w-7 bg-neutral-100;
  }

  &__price {
    @apply h-7 w-20 bg-neutral-100;
  }

  &__add-to-cart {
    @apply flex h-9 items-stretch rounded-[#{$inner-radius}] border-2 border-neutral-100;
  }

  &__quantity {
    @apply flex w-1/2 items-center justify-center;
  }

  &__count {
    @apply h-4 w-1/5 bg-neutral-100;
  }

  &__button {
    @apply flex w-1/2 items-center justify-center bg-neutral-100;
  }

  &__badges {
    @apply mt-5 flex items-center gap-1;
  }

  &__badge {
    @apply h-[1.375rem] rounded-full bg-neutral-100;

    &--stock {
      @apply w-19;
    }

    &--cart {
      @apply w-[3.625rem];
    }
  }
}
</style>
