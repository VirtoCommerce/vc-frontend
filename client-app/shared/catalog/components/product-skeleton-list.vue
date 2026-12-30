<template>
  <div class="product-skeleton-list product-skeleton-list--mobile-view--compact">
    <div class="product-skeleton-list__wrapper">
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
  </div>
</template>

<style lang="scss">
@use "@/ui-kit/styles/product-card-compact" as *;

.product-skeleton-list {
  // Half the theme radius: the corners of the card and of the blocks inside it.
  $inner-radius: "calc(var(--vc-radius)/2)";
  $add-to-cart-width: 12.9375rem;
  $compact: "";

  // A container like the product card, so the row switches on the card's steps.
  @apply @container;

  &--mobile-view {
    &--compact {
      $compact: &;
    }
  }

  // The photo's column is as wide as the photo. Under containers.2xl the actions take a line of their own under the
  // add-to-cart, at its end; from containers.2xl they go under the product's lines, and from containers.4xl they end
  // the row, as in the loaded row. From containers.sm to containers.2xl the add-to-cart's column is 40% of the row
  // inside its padding.
  &__wrapper {
    @apply grid gap-x-3.5 bg-additional-50 px-4 pb-5 pt-4;

    grid-template-columns: min-content 1fr;
    grid-template-areas:
      "image   product"
      "image   stock"
      "image   pricing"
      "image   add-to-cart"
      "actions actions";

    @container (min-width: theme("containers.sm")) {
      grid-template-columns: min-content 40% 1fr;
      grid-template-areas:
        "image   product     product"
        "image   stock       stock"
        "image   pricing     pricing"
        "image   add-to-cart ."
        "actions actions     actions";
    }

    @container (min-width: theme("containers.2xl")) {
      @apply items-center rounded-[#{$inner-radius}] py-3.5 shadow outline outline-1 outline-offset-0 outline-neutral-200;

      grid-template-columns: min-content 1fr 7.875rem $add-to-cart-width;
      grid-template-areas:
        "image product pricing add-to-cart"
        "image stock   pricing add-to-cart"
        "image actions pricing add-to-cart"
        "image .       pricing add-to-cart";

      &:hover {
        @apply shadow-lg;
      }
    }

    @container (min-width: theme("containers.4xl")) {
      grid-template-columns: min-content 1fr 7rem 8.75rem $add-to-cart-width auto;
      grid-template-areas: "image product stock pricing add-to-cart actions";
    }

    #{$compact} & {
      @include product-card-compact {
        @apply gap-x-0 p-3;

        grid-template-columns: min-content minmax(0, 1fr) auto auto;
        grid-template-areas:
          "image   product product     actions"
          "divider divider divider     divider"
          "pricing pricing add-to-cart add-to-cart"
          "stock   stock   stock       stock";

        @container (width < theme("containers.xs")) {
          grid-template-areas:
            "image       product     product     actions"
            "divider     divider     divider     divider"
            "pricing     pricing     pricing     pricing"
            "add-to-cart add-to-cart add-to-cart add-to-cart"
            "stock       stock       stock       stock";
        }

        &::before {
          grid-area: divider;

          @apply content-[''] my-3 border-t border-neutral-200;
        }
      }
    }
  }

  &__media {
    @apply contents;
  }

  &__image {
    grid-area: image;

    @apply relative block size-18 bg-neutral-100;

    @container (min-width: theme("containers.2xl")) {
      @apply size-[5.375rem];
    }

    #{$compact} & {
      @include product-card-compact {
        @apply me-3 size-14;
      }
    }
  }

  &__actions {
    grid-area: actions;

    @apply mt-3 flex w-full justify-end gap-3.5;

    @container (min-width: theme("containers.2xl")) {
      @apply justify-start place-self-end gap-3;
    }

    @container (min-width: theme("containers.4xl")) {
      @apply mt-0 place-self-center;
    }

    #{$compact} & {
      @include product-card-compact {
        @apply mt-0.5 ms-3.5 w-auto;
      }
    }
  }

  &__action {
    @apply size-5 rounded-full bg-neutral-100;

    @container (min-width: theme("containers.2xl")) {
      @apply size-4;
    }

    // The compact row has one button, its menu's.
    &:not(:first-child) {
      #{$compact} & {
        @include product-card-compact {
          @apply hidden;
        }
      }
    }
  }

  &__product {
    grid-area: product;

    @apply flex w-full grow flex-col gap-1;

    @container (min-width: theme("containers.2xl")) {
      @apply mt-1;
    }

    @container (min-width: theme("containers.4xl")) {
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

    // Two lines in the compact row, as many as its title takes at most.
    &:nth-child(2) {
      #{$compact} & {
        @include product-card-compact {
          @apply hidden;
        }
      }
    }
  }

  &__properties {
    @apply hidden w-full grid-cols-[40%_1fr] gap-x-1.5;

    @container (min-width: theme("containers.4xl")) {
      @apply grid;
    }

    #{$compact} & {
      @include product-card-compact {
        @apply grid;
      }
    }
  }

  &__property-name {
    @apply pb-px pt-0.5;
  }

  &__property-value {
    @apply flex items-end pb-px ps-1 pt-0.5;
  }

  // One line of properties in the compact row: the first name and its value.
  &__property-name:nth-child(n + 3),
  &__property-value:nth-child(n + 3) {
    #{$compact} & {
      @include product-card-compact {
        @apply hidden;
      }
    }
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

    @container (min-width: theme("containers.4xl")) {
      @apply mt-0 w-full;
    }

    #{$compact} & {
      @include product-card-compact {
        @apply border-t border-dashed border-neutral-200 pt-2.5;
      }
    }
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

  &__pricing {
    grid-area: pricing;

    @apply mt-3.5 flex w-full items-end gap-2;

    @container (min-width: theme("containers.2xl")) {
      @apply mt-0 flex-col;
    }

    @container (min-width: theme("containers.4xl")) {
      @apply pe-2;
    }

    #{$compact} & {
      @include product-card-compact {
        @apply mt-0 w-auto self-center;
      }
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

    @apply mt-3 flex h-9 w-full items-stretch rounded-[#{$inner-radius}] border-2 border-neutral-100;

    @container (min-width: theme("containers.2xl")) {
      @apply mt-2.5;
    }

    #{$compact} & {
      @include product-card-compact {
        @apply mt-0 w-48 max-w-full justify-self-end;

        @container (width < theme("containers.xs")) {
          @apply mt-2;
        }
      }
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
