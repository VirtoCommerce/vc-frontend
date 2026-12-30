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
@use "@/ui-kit/styles/line-item-compact" as *;

// Mirrors the loaded line item: a row of the list's table, and a card where the compact line item is one. The width is
// of the list around it, the container.
.wishlist-product-item-skeleton {
  @apply flex items-center gap-x-8 px-6 pb-5 pt-3;

  @include line-item-compact {
    @apply flex-wrap gap-x-3 gap-y-2 p-3.5 rounded-[--vc-radius] border border-neutral-200 bg-additional-50;

    &::before {
      @apply content-[''] order-1 basis-full mt-1 mb-0.5 border-t border-dashed border-neutral-200;
    }
  }

  &__product {
    @apply flex grow items-center;

    @include line-item-compact {
      @apply w-full items-stretch gap-3 pb-3 mb-1 border-b border-neutral-200;
    }
  }

  &__image {
    @apply size-16 me-4 border border-neutral-100 bg-neutral-100;

    @include line-item-compact {
      @apply shrink-0 size-14 me-0;
    }
  }

  &__name {
    @apply flex grow flex-col gap-1.5;
  }

  &__price {
    @apply flex flex-col w-32 shrink-0 items-start gap-1.5;

    @include line-item-compact {
      @apply w-auto grow shrink basis-0;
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
    @apply flex w-48 shrink-0 flex-col justify-center gap-4;

    @include line-item-compact {
      @apply contents;
    }
  }

  &__quantity {
    @apply flex;

    @include line-item-compact {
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

    @include line-item-compact {
      @apply order-2;
    }
  }

  &__actions {
    @apply block ms-auto shrink-0;

    @include line-item-compact {
      @apply hidden;
    }
  }

  &__action {
    @apply size-7 bg-neutral-100;
  }
}
</style>
