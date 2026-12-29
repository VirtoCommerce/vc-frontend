<template>
  <div class="wishlist-product-item-skeleton">
    <div class="wishlist-product-item-skeleton__product">
      <div class="wishlist-product-item-skeleton__image"></div>

      <div class="wishlist-product-item-skeleton__name">
        <div class="wishlist-product-item-skeleton__line"></div>

        <div class="wishlist-product-item-skeleton__line wishlist-product-item-skeleton__line--three-fifths"></div>
      </div>
    </div>

    <div class="wishlist-product-item-skeleton__price">
      <div class="wishlist-product-item-skeleton__line wishlist-product-item-skeleton__line--three-fifths"></div>

      <div class="wishlist-product-item-skeleton__line wishlist-product-item-skeleton__line--four-fifths"></div>
    </div>

    <div class="wishlist-product-item-skeleton__add-to-cart">
      <div class="wishlist-product-item-skeleton__quantity">
        <div class="wishlist-product-item-skeleton__input"></div>

        <div class="wishlist-product-item-skeleton__button"></div>
      </div>

      <div class="wishlist-product-item-skeleton__stock"></div>
    </div>

    <div class="wishlist-product-item-skeleton__actions">
      <div class="wishlist-product-item-skeleton__action"></div>
    </div>
  </div>
</template>

<style lang="scss">
// Mirrors the loaded line item: a card under lg, a row of the list's table from lg.
.wishlist-product-item-skeleton {
  @media (width < theme("screens.lg")) {
    @apply flex flex-wrap items-center gap-x-3 gap-y-2 p-3.5 rounded-[--vc-radius] border border-neutral-200 bg-additional-50;

    &::before {
      @apply content-[''] order-1 basis-full mt-1 mb-0.5 border-t border-dashed border-neutral-200;
    }
  }

  @media (width >= theme("screens.lg")) {
    @apply flex items-center gap-x-8 px-6 pb-5 pt-3;
  }

  &__product {
    @apply flex w-full gap-3 pb-3 mb-1 border-b border-neutral-200;

    @media (width >= theme("screens.lg")) {
      @apply w-auto grow items-center gap-0 pb-0 mb-0 border-b-0;
    }
  }

  &__image {
    @apply shrink-0 size-14 border border-neutral-100 bg-neutral-100;

    @media (width >= theme("screens.lg")) {
      @apply shrink size-16 me-4;
    }
  }

  &__name {
    @apply flex grow flex-col gap-1.5;
  }

  &__price {
    @apply flex flex-col grow basis-0 items-start gap-1.5;

    @media (width >= theme("screens.lg")) {
      @apply w-32 grow-0 shrink-0 basis-auto;
    }
  }

  &__line {
    @apply h-4 bg-neutral-100;

    &--three-fifths {
      @apply w-3/5;
    }

    &--four-fifths {
      @apply w-4/5;
    }
  }

  &__add-to-cart {
    @apply contents;

    @media (width >= theme("screens.lg")) {
      @apply flex w-48 shrink-0 flex-col justify-center gap-4;
    }
  }

  &__quantity {
    @apply flex;

    @media (width < theme("screens.lg")) {
      @apply w-48;
    }
  }

  &__input {
    @apply h-9 w-full flex-1 border border-e-0 border-neutral-100;
  }

  &__button {
    @apply w-2/5 bg-neutral-100;
  }

  &__stock {
    @apply h-5 w-2/5 bg-neutral-100;

    @media (width < theme("screens.lg")) {
      @apply order-2;
    }
  }

  &__actions {
    @apply hidden;

    @media (width >= theme("screens.lg")) {
      @apply block ms-auto shrink-0;
    }
  }

  &__action {
    @apply size-7 bg-neutral-100;
  }
}
</style>
