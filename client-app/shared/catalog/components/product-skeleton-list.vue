<template>
  <div class="product-skeleton-list">
    <div class="product-skeleton-list__media">
      <div class="product-skeleton-list__image"></div>

      <div class="product-skeleton-list__actions">
        <div class="product-skeleton-list__action"></div>

        <div class="product-skeleton-list__action"></div>
      </div>
    </div>

    <div class="product-skeleton-list__product">
      <div class="product-skeleton-list__maker"></div>

      <div class="product-skeleton-list__title">
        <div class="product-skeleton-list__line"></div>

        <div class="product-skeleton-list__line"></div>

        <div class="product-skeleton-list__line product-skeleton-list__line--short"></div>
      </div>

      <div class="product-skeleton-list__properties">
        <div class="product-skeleton-list__property-name">
          <div class="product-skeleton-list__bar product-skeleton-list__bar--third"></div>
        </div>

        <div class="product-skeleton-list__property-value">
          <div class="product-skeleton-list__bar product-skeleton-list__bar--two-thirds"></div>
        </div>

        <div class="product-skeleton-list__property-name">
          <div class="product-skeleton-list__bar product-skeleton-list__bar--four-fifths"></div>
        </div>

        <div class="product-skeleton-list__property-value">
          <div class="product-skeleton-list__bar product-skeleton-list__bar--half"></div>
        </div>
      </div>
    </div>

    <div class="product-skeleton-list__stock">
      <div class="product-skeleton-list__badge product-skeleton-list__badge--stock"></div>

      <div class="product-skeleton-list__badge product-skeleton-list__badge--cart"></div>
    </div>

    <div class="product-skeleton-list__pricing">
      <div class="product-skeleton-list__price-from"></div>

      <div class="product-skeleton-list__price"></div>
    </div>

    <div class="product-skeleton-list__add-to-cart">
      <div class="product-skeleton-list__quantity">
        <div class="product-skeleton-list__count"></div>
      </div>

      <div class="product-skeleton-list__button"></div>
    </div>
  </div>
</template>

<style lang="scss">
.product-skeleton-list {
  @apply grid gap-x-3.5 bg-additional-50 px-4 pb-5 pt-4;

  grid-template-columns: 72px 1fr;
  grid-template-areas:
    "media product"
    "media stock"
    "media pricing"
    "media add-to-cart"
    "media .";

  @media (min-width: theme("screens.sm")) {
    grid-template-columns: 72px 1fr 40%;
    grid-template-areas:
      "image product pricing"
      "image product add-to-cart"
      "image stock   add-to-cart"
      "image actions add-to-cart";
  }

  @media (min-width: theme("screens.lg")) {
    @apply place-items-center rounded py-3.5 shadow outline outline-1 outline-offset-0 outline-neutral-200;

    grid-template-columns: 72px 1fr 126px 207px;
    grid-template-areas:
      "image product pricing add-to-cart"
      "image stock   pricing add-to-cart"
      "image actions pricing add-to-cart"
      "image .       pricing add-to-cart";

    &:hover {
      @apply shadow-lg;
    }
  }

  @media (min-width: theme("screens.xl")) {
    grid-template-columns: 86px 1fr 7rem 140px 207px auto;
    grid-template-areas: "image product stock pricing add-to-cart actions";
  }

  &__media {
    grid-area: media;

    @media (min-width: theme("screens.sm")) {
      @apply contents;
    }
  }

  &__image {
    grid-area: image;

    @apply relative block size-[72px] bg-neutral-100;

    @media (min-width: theme("screens.xl")) {
      @apply size-[86px];
    }
  }

  &__actions {
    grid-area: actions;

    @apply mt-3 flex w-full justify-center gap-3.5;

    @media (min-width: theme("screens.sm")) {
      @apply justify-start place-self-end;
    }

    @media (min-width: theme("screens.lg")) {
      @apply mt-3 gap-3;
    }

    @media (min-width: theme("screens.xl")) {
      @apply mt-0 place-self-center;
    }
  }

  &__action {
    @apply size-5 rounded-full bg-neutral-100;

    @media (min-width: theme("screens.lg")) {
      @apply size-4;
    }
  }

  &__product {
    grid-area: product;

    @apply flex w-full grow flex-col gap-1;

    @media (min-width: theme("screens.lg")) {
      @apply mt-1;
    }

    @media (min-width: theme("screens.2xl")) {
      @apply pe-2;
    }
  }

  &__maker {
    @apply h-3 w-1/4 bg-neutral-100;
  }

  &__title {
    @apply flex flex-col gap-1;
  }

  &__line {
    @apply h-4 bg-neutral-100;

    &--short {
      @apply w-2/3;
    }
  }

  &__properties {
    @apply hidden w-full grid-cols-[40%_1fr] gap-x-1.5;

    @media (min-width: theme("screens.xl")) {
      @apply grid;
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

    &--third {
      @apply w-1/3;
    }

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

  &__stock {
    grid-area: stock;

    @apply mt-3 flex flex-wrap items-center gap-1;

    @media (min-width: theme("screens.xl")) {
      @apply mt-0 w-full;
    }
  }

  &__badge {
    @apply h-[22px] rounded-full bg-neutral-100;

    &--stock {
      @apply w-[76px];
    }

    &--cart {
      @apply w-[58px];
    }
  }

  &__pricing {
    grid-area: pricing;

    @apply mt-3.5 flex w-full items-end gap-2;

    @media (min-width: theme("screens.sm")) {
      @apply mt-0;
    }

    @media (min-width: theme("screens.lg")) {
      @apply flex-col;
    }

    @media (min-width: theme("screens.2xl")) {
      @apply pe-2;
    }
  }

  &__price-from {
    @apply h-4 w-7 bg-neutral-100;
  }

  &__price {
    @apply h-7 w-20 bg-neutral-100;
  }

  &__add-to-cart {
    grid-area: add-to-cart;

    @apply mt-3 flex h-9 w-full items-stretch rounded border-2 border-neutral-100;

    @media (min-width: theme("screens.sm")) {
      @apply mt-2.5;
    }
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
}
</style>
