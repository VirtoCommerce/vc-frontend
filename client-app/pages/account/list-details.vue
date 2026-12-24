<template>
  <div>
    <VcLoaderOverlay :visible="!listLoading && cartLoading" fixed-spinner />

    <BackButtonInHeader v-if="isMobile" @click="$router.back()" />

    <div class="flex flex-col">
      <!-- Title block -->
      <div class="contents md:flex md:flex-wrap md:items-center md:justify-between md:gap-3">
        <VcTypography v-if="actualListName" tag="h1" truncate>
          {{ actualListName }}
        </VcTypography>

        <!-- Title skeleton -->
        <div v-else class="w-2/3 bg-neutral-200 text-3xl md:w-1/3">{{ props.listName ?? "&nbsp;" }}</div>

        <div class="order-last mt-8 flex flex-wrap gap-3 md:ms-0 md:mt-0 md:shrink-0 lg:my-0">
          <VcButton
            data-test-id="add-all-to-cart-button"
            :disabled="loading || !pagedListItems.length"
            size="sm"
            variant="outline"
            prepend-icon="cart"
            class="w-full md:order-last md:w-auto"
            @click="addAllListItemsToCart"
          >
            {{ $t("shared.wishlists.list_details.add_all_to_cart_button") }}
          </VcButton>

          <VcButton
            :disabled="loading || !pagedListItems.length"
            :loading="createCartFromWishlistLoading"
            size="sm"
            prepend-icon="cart-check"
            class="w-full md:order-last md:w-auto"
            @click="buyNow"
          >
            {{ $t("common.buttons.buy_now") }}
          </VcButton>

          <VcButton
            :disabled="loading || !isDirty || !list"
            size="sm"
            variant="outline"
            prepend-icon="save-v2"
            class="grow"
            @click="openSaveChangesModal"
          >
            {{ $t("common.buttons.save_changes") }}
          </VcButton>

          <VcButton
            :disabled="loading || !list"
            size="sm"
            variant="outline"
            prepend-icon="settings"
            class="grow"
            @click="openListSettingsModal"
          >
            {{ $t("shared.wishlists.list_details.list_settings_button") }}
          </VcButton>

          <VcButton
            v-if="canShare"
            :disabled="loading"
            size="sm"
            variant="outline"
            prepend-icon="users"
            class="grow"
            @click="openShareListModal"
          >
            {{ $t("shared.wishlists.list_card.share_button") }}
          </VcButton>
        </div>
      </div>

      <div ref="listElement" class="mt-5 w-full">
        <!-- Skeletons: keyed off this page's own fetch, not the shared `listLoading`, which every `useWishlists`
             caller raises — a save from the Rename or Share dialog would otherwise swap the whole table for one. -->
        <WishlistProductsSkeleton v-if="listFetching" :itemsCount="actualPageRowsCount" />

        <!-- List details -->
        <template v-else-if="!!list?.items?.length">
          <VcWidget size="lg">
            <div class="flex flex-col gap-6">
              <WishlistLineItems
                :items="pagedListItems"
                :pending-items="pendingItems"
                @update:cart-item="addOrUpdateCartItem"
                @update:list-item="updateWishListItem"
                @remove:items="openDeleteProductModal"
                @link-click="selectItemEvent"
              />

              <p v-if="page >= PAGE_LIMIT" class="my-3 text-center">{{ $t("ui_kit.reach_limit.page_limit") }}</p>

              <VcPagination
                v-if="pagesCount > 1"
                v-model:page="page"
                :pages="Math.min(pagesCount, PAGE_LIMIT)"
                :scroll-target="listElement"
                :scroll-offset="60"
              />
            </div>
          </VcWidget>
        </template>

        <!-- Empty list -->
        <VcEmptyView
          v-else-if="list?.items?.length === 0"
          icon="lists"
          :text="$t('shared.wishlists.list_details.empty_states.no_data.title')"
          :description="$t('shared.wishlists.list_details.empty_states.no_data.description')"
        >
          <template #button>
            <VcButton v-if="!!continue_shopping_link" :external-link="continue_shopping_link">
              {{ $t("shared.wishlists.list_details.empty_list_button") }}
            </VcButton>

            <VcButton v-else to="/">
              {{ $t("shared.wishlists.list_details.empty_list_button") }}
            </VcButton>
          </template>
        </VcEmptyView>

        <Error404 v-else-if="!listLoading && !list" />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { breakpointsTailwind, useBreakpoints } from "@vueuse/core";
import { cloneDeep, isEqual, keyBy, pick } from "lodash-es";
import { computed, ref, watchEffect, defineAsyncComponent } from "vue";
import { useI18n } from "vue-i18n";
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from "vue-router";
import { WishlistAccessType } from "@/core/api/graphql/types";
import { useAnalytics, useHistoricalEvents, usePageHead } from "@/core/composables";
import { useAnalyticsUtils } from "@/core/composables/useAnalyticsUtils";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { PAGE_LIMIT } from "@/core/constants";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";
import { getProductListIndex, prepareLineItem, Logger } from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { useUser } from "@/shared/account/composables";
import { dataChangedEvent, useBroadcast } from "@/shared/broadcast";
import { useShortCart, getItemsForAddBulkItemsToCartResultsModal, isAddedToCart } from "@/shared/cart";
import { SaveChangesModal } from "@/shared/common";
import { BackButtonInHeader } from "@/shared/layout";
import { useModal } from "@/shared/modal";
import {
  useWishlists,
  AddOrUpdateWishlistModal,
  DeleteWishlistProductModal,
  ShareWishlistModal,
  WishlistLineItems,
  WishlistProductsSkeleton,
} from "@/shared/wishlists";
import type {
  InputUpdateWishlistItemsType,
  InputUpdateWishlistLineItemType,
  LineItemType,
  Product,
  ShortCartFragment,
} from "@/core/api/graphql/types";
import type { PreparedLineItemType } from "@/core/types";
import type { RouteLocationNormalized } from "vue-router";
import AddBulkItemsToCartResultsModal from "@/shared/cart/components/add-bulk-items-to-cart-results-modal.vue";

interface IProps {
  listId: string;
  listName?: string;
}

const props = withDefaults(defineProps<IProps>(), {
  listName: undefined,
});

const Error404 = defineAsyncComponent(() => import("@/pages/404.vue"));

const { getModuleSettings } = useModuleSettings(MODULE_XAPI_KEYS.MODULE_ID);
const { t } = useI18n();
const { analytics } = useAnalytics();
const broadcast = useBroadcast();
const { openModal } = useModal();
const { isCorporateMember } = useUser();
const { listLoading, list, fetchWishList, updateItemsInWishlist } = useWishlists();
const {
  loading: cartLoading,
  changing: cartChanging,
  cart,
  addItemsToCart,
  addToCart,
  changeItemQuantity,
  createCartFromWishlist,
  createCartFromWishlistLoading,
} = useShortCart();
const breakpoints = useBreakpoints(breakpointsTailwind);
const { trackAddItemToCart, trackAddItemsToCart } = useAnalyticsUtils();
const { pushHistoricalEvent } = useHistoricalEvents();

usePageHead({
  title: computed(() => t("pages.account.list_details.meta.title", [list.value?.name])),
});

const router = useRouter();

const { continue_shopping_link } = getModuleSettings({
  [MODULE_XAPI_KEYS.CONTINUE_SHOPPING_LINK]: "continue_shopping_link",
});

const itemsPerPage = ref(6);
const page = ref(1);
// `list` is module-scoped and survives navigation, so re-entering a list leaves last visit's data in place while
// this page's own buffer is still empty. Its own flag is the only thing that knows the difference.
const listFetching = ref(true);
const wishlistItems = ref<LineItemType[]>([]);
const listElement = ref<HTMLElement | undefined>();
const pendingItems = ref<Record<string, boolean>>({});

const cartItemsBySkus = computed(() => keyBy(cart.value?.items, "sku"));
const preparedLineItems = computed<PreparedLineItemType[]>(() =>
  wishlistItems.value.map((item) => prepareLineItem(item, cartItemsBySkus.value[item.sku]?.quantity)),
);
const loading = computed<boolean>(() => listLoading.value || cartLoading.value || cartChanging.value);
const pagesCount = computed<number>(() => Math.ceil((wishlistItems.value.length ?? 0) / itemsPerPage.value));
const pagedListItems = computed<PreparedLineItemType[]>(() =>
  preparedLineItems.value.slice((page.value - 1) * itemsPerPage.value, page.value * itemsPerPage.value),
);
const actualPageRowsCount = computed<number>(() => pagedListItems.value.length || itemsPerPage.value);
const isDirty = computed<boolean>(() => {
  const originalItemsToCompare = (list.value?.items ?? []).map((item) => pick(item, ["productId", "quantity"]));
  const changedItemsToCompare = (wishlistItems.value ?? []).map((item) => pick(item, ["productId", "quantity"]));
  return !isEqual(originalItemsToCompare, changedItemsToCompare);
});
const wishlistListProperties = computed(() => ({
  item_list_id: "wishlist",
  item_list_name: `Wishlist "${list.value?.name}"`,
  related_id: list.value?.id,
  related_type: "wishlist",
}));

const actualListName = computed(() => props.listName ?? list.value?.name);

const isMobile = breakpoints.smaller("lg");

// `isOwner` as well as write access: the two are independent, and changing the scope revokes an audience a
// non-owner cannot even see — the backend resolves `targets` for the owner only.
const canShare = computed(
  () =>
    isCorporateMember.value &&
    !!list.value?.sharingSetting?.isOwner &&
    list.value?.sharingSetting?.access === WishlistAccessType.Write,
);

function openListSettingsModal(): void {
  openModal({
    component: AddOrUpdateWishlistModal,
    props: {
      list: list.value,
    },
  });
}

function openShareListModal(): void {
  openModal({
    component: ShareWishlistModal,
    props: {
      list: list.value,
    },
  });
}

async function addAllListItemsToCart(): Promise<void> {
  if (!list.value || !wishlistItems.value.length) {
    return;
  }

  const newCartItems = wishlistItems.value.map(({ productId, quantity }) => ({ productId, quantity }));
  const previousCart = cart.value;
  const updatedCart = await addItemsToCart(newCartItems);

  const products = wishlistItems.value
    .filter((item) => isAddedToCart(updatedCart, item.productId, previousCart))
    .map((item) => item.product)
    .filter((product): product is NonNullable<typeof product> => !!product);

  if (products.length) {
    trackAddItemsToCart(products);
    void pushHistoricalEvent({ eventType: "addToCart", productIds: products.map((product) => product.id) });
  }

  showResultModal(wishlistItems.value, previousCart);
}

async function updateItems() {
  const payload: InputUpdateWishlistItemsType = {
    listId: list.value!.id,
    items: wishlistItems.value
      .filter((el) => !!el.product)
      .map<InputUpdateWishlistLineItemType>((item) => ({
        lineItemId: item.id,
        quantity: item.quantity,
      })),
  };
  await updateItemsInWishlist(payload);
}

async function openSaveChangesModal(): Promise<boolean> {
  return await new Promise<boolean>((resolve) => {
    const closeModal = openModal({
      component: SaveChangesModal,
      props: {
        title: t("pages.account.list_details.save_changes"),
        message: t("pages.account.list_details.save_changes_message"),
        onConfirm: async () => {
          closeModal();
          await updateItems();
          resolve(true);
        },
        onClose: () => {
          wishlistItems.value = cloneDeep(list.value!.items!);
          resolve(true);
        },
      },
    });
  });
}

function showResultModal(items: LineItemType[], previousCart?: ShortCartFragment) {
  openModal({
    component: AddBulkItemsToCartResultsModal,
    props: {
      listName: list.value?.name,
      items: getItemsForAddBulkItemsToCartResultsModal(items, cart.value!, previousCart),
    },
  });
}

function updateWishListItem(item: PreparedLineItemType, quantity: number): void {
  const existItem = wishlistItems.value?.find((i) => i.id === item.id);
  if (existItem) {
    existItem.quantity = quantity;
  }
}

async function addOrUpdateCartItem(item: PreparedLineItemType, quantity: number): Promise<void> {
  const lineItem: LineItemType | undefined = wishlistItems.value.find(
    (listItem) => listItem.productId === item.productId,
  );

  if (!lineItem?.product || pendingItems.value[lineItem.id]) {
    return;
  }

  const itemInCart = cart.value?.items?.find((cartItem) => cartItem.productId === item.productId);

  pendingItems.value[lineItem.id] = true;
  try {
    if (itemInCart) {
      if (itemInCart.quantity !== quantity) {
        await changeItemQuantity(itemInCart.id, quantity);
      }
    } else {
      const updatedCart = await addToCart(lineItem.product.id, quantity);

      if (isAddedToCart(updatedCart, lineItem.product.id)) {
        trackAddItemToCart(lineItem.product, quantity);
        void pushHistoricalEvent({ eventType: "addToCart", productId: lineItem.product.id });
      }
    }
  } finally {
    pendingItems.value[lineItem.id] = false;
  }

  showResultModal([lineItem]);
}

function openDeleteProductModal(values: string[]): void {
  const item = list.value?.items?.find((i) => values.includes(i.id));

  if (item) {
    openModal({
      component: DeleteWishlistProductModal,
      props: {
        listId: list.value?.id,
        listItem: item,
        loading: loading.value,

        onResult() {
          const previousPagesCount = pagesCount.value;

          void broadcast.emit(dataChangedEvent);

          wishlistItems.value = wishlistItems.value?.filter((listItem) => listItem.id !== item.id);

          /**
           * If you were on the last page, and after deleting the product
           * the number of pages has decreased, go to the previous page
           */
          if (previousPagesCount > 1 && previousPagesCount === page.value && previousPagesCount > pagesCount.value) {
            page.value -= 1;
          }
        },
      },
    });
  }
}

async function canChangeRoute(to: RouteLocationNormalized): Promise<boolean> {
  return to.name === "NoAccess" || !list.value || !isDirty.value || (await openSaveChangesModal());
}

function selectItemEvent(item: Product | undefined): void {
  if (!item) {
    return;
  }

  analytics("selectItem", item, {
    ...wishlistListProperties.value,
    index: getProductListIndex(reportedProducts, item.id),
  });
}

async function buyNow() {
  if (!list.value?.id) {
    return;
  }

  if (isDirty.value) {
    await openSaveChangesModal();
  }

  try {
    const result = await createCartFromWishlist(list.value.id);
    if (!result?.data?.createCartFromWishlist?.id) {
      Logger.error("Can't create cart from wishlist", result);
      return;
    }

    void router.push({ name: ROUTES.CART_ID.NAME, params: { cartId: result.data.createCartFromWishlist.id } });
  } catch (error) {
    Logger.error("Can't create cart from wishlist", error);
  }
}

onBeforeRouteLeave(canChangeRoute);
onBeforeRouteUpdate(canChangeRoute);

watchEffect(async () => {
  listFetching.value = true;

  try {
    await fetchWishList(props.listId);
    page.value = 1;
    wishlistItems.value = cloneDeep(list.value?.items) ?? [];
  } finally {
    listFetching.value = false;
  }
});

/**
 * Send Google Analytics event for related products.
 */
// Reported once per list: saving from the Rename or Share dialog reassigns `list`, which would otherwise send a
// second impression for the same items with no navigation in between.
let reportedListId: string | undefined;
let reportedProducts: { id: string }[] = [];

watchEffect(() => {
  const items = list.value?.items
    ?.map((item) => item.product!)
    // filtering of deleted products
    .filter(Boolean);

  if (items?.length && list.value?.id !== reportedListId) {
    reportedListId = list.value?.id;
    reportedProducts = items;
    analytics("viewItemList", items, wishlistListProperties.value);
  }
});
</script>
