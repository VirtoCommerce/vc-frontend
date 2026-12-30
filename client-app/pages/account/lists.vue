<template>
  <div class="lists">
    <!-- Title block -->
    <div class="lists__header">
      <VcTypography tag="h1">
        {{ $t("shared.account.navigation.links.lists") }}
      </VcTypography>

      <VcButton
        v-if="lists.length || loading"
        data-test-id="create-wishlist-button"
        :disabled="creationButtonDisabled"
        size="sm"
        variant="outline"
        prepend-icon="plus"
        @click="openCreateListModal"
      >
        <span class="lists__create-button-label lists__create-button-label--full">
          {{ $t("pages.account.lists.create_list_button") }}
        </span>

        <span class="lists__create-button-label lists__create-button-label--short">
          {{ $t("pages.account.lists.create_list_button_mobile") }}
        </span>
      </VcButton>
    </div>

    <!-- Lists / Skeletons -->
    <div v-if="loading || lists.length" :class="['lists__container', { 'lists__container--rows': !isMobile }]">
      <div class="lists__items">
        <template v-if="showSkeletons">
          <ItemCardSkeleton v-if="isMobile" :rows="SKELETON_ROWS" :description-lines="0" meta status />

          <template v-else>
            <WishlistCardSkeleton v-for="item in SKELETON_ROWS" :key="item" />
          </template>
        </template>

        <template v-else>
          <component
            :is="isMobile ? WishlistMobileCard : WishlistCard"
            v-for="list in lists"
            :key="list.id"
            :list="list"
            @settings="openListSettingsModal(list)"
            @share="openShareListModal(list)"
            @remove="openDeleteListModal(list)"
          />
        </template>
      </div>
    </div>

    <!-- Empty -->
    <VcEmptyView
      v-else
      icon="lists"
      :text="$t('pages.account.lists.empty_states.no_data.title')"
      :description="$t('pages.account.lists.empty_states.no_data.description')"
    >
      <template #button>
        <VcButton data-test-id="create-wishlist-button" prepend-icon="plus" @click="openCreateListModal">
          {{ $t("pages.account.lists.create_list_button") }}
        </VcButton>
      </template>
    </VcEmptyView>
  </div>
</template>

<script setup lang="ts">
import { invoke } from "@vueuse/core";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { usePageHead, useThemeContext } from "@/core/composables";
import { DEFAULT_WISHLIST_LIMIT } from "@/core/constants";
import { useModal } from "@/shared/modal";
import {
  AddOrUpdateWishlistModal,
  DeleteWishlistsModal,
  ShareWishlistModal,
  UnsuccessfulCreateWishlistModal,
  useWishlists,
  WishlistCard,
  WishlistCardSkeleton,
  WishlistMobileCard,
} from "@/shared/wishlists";
import { useBreakpoints } from "@/ui-kit/composables";
import { BREAKPOINTS } from "@/ui-kit/constants";
import type { WishlistType } from "@/core/api/graphql/types";
import ItemCardSkeleton from "@/shared/common/components/item-card-skeleton.vue";

const SKELETON_ROWS = 10;

const { t } = useI18n();
const { themeContext } = useThemeContext();
const { openModal } = useModal();
const { loading, lists, fetchWishlists } = useWishlists();

const isMobile = useBreakpoints(BREAKPOINTS).smaller("lg");

usePageHead({
  title: t("pages.account.lists.meta.title"),
});

const listsLimit = themeContext.value?.settings?.wishlists_limit || DEFAULT_WISHLIST_LIMIT;

// `lists` is module-scoped and survives navigation, so on a revisit only this page's own flag knows it is stale.
const listsFetching = ref(true);

const creationButtonDisabled = computed(() => lists.value.length >= listsLimit);
// Not the shared `loading` alone: a save from the Rename or Share dialog raises it for its refetch, and swapping the
// cards out then takes away the menu trigger the dialog hands the focus back to.
const showSkeletons = computed(() => listsFetching.value || (loading.value && !lists.value.length));

function openCreateListModal() {
  if (creationButtonDisabled.value) {
    openModal({
      component: UnsuccessfulCreateWishlistModal,
    });
  } else {
    openModal({
      component: AddOrUpdateWishlistModal,
    });
  }
}

function openListSettingsModal(list: WishlistType) {
  openModal({
    component: AddOrUpdateWishlistModal,
    props: {
      list,
    },
  });
}

function openShareListModal(list: WishlistType) {
  openModal({
    component: ShareWishlistModal,
    props: {
      list,
    },
  });
}

function openDeleteListModal(list: WishlistType) {
  openModal({
    component: DeleteWishlistsModal,
    props: {
      list,
    },
  });
}

void invoke(async () => {
  try {
    await fetchWishlists();
  } finally {
    listsFetching.value = false;
  }
});
</script>

<style lang="scss">
.lists {
  &__header {
    @apply flex items-center justify-between;
  }

  &__create-button-label {
    &--full {
      @apply hidden;

      @media (min-width: theme("screens.sm")) {
        @apply inline;
      }
    }

    &--short {
      @media (min-width: theme("screens.sm")) {
        @apply hidden;
      }
    }
  }

  &__container {
    // Without the container the row layout of the lists and their skeletons never switches on.
    &--rows {
      @apply @container;
    }
  }

  &__items {
    @apply flex flex-col gap-y-[var(--vc-table-mobile-cards-gap,0.75rem)];

    @container (min-width: theme("containers.xl")) {
      @apply grid grid-cols-[fit-content(40%)_minmax(0,1fr)_auto_auto_auto] gap-y-2.5;
    }
  }
}
</style>
