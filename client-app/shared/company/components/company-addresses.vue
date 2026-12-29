<template>
  <VcWidget class="company-addresses" size="lg">
    <div v-if="addresses.length || loading" class="company-addresses__header">
      <VcTypography tag="h2" variant="h3">
        {{ $t("pages.company.info.content_header") }}
      </VcTypography>

      <VcButton v-if="editable" size="sm" variant="outline" @click="openAddOrUpdateCompanyAddressModal()">
        <span class="company-addresses__add-label company-addresses__add-label--short">{{
          $t("pages.company.info.buttons.add_new_address_mobile")
        }}</span>

        <span class="company-addresses__add-label company-addresses__add-label--full">{{
          $t("pages.company.info.buttons.add_new_address")
        }}</span>
      </VcButton>
    </div>

    <VcEmptyView
      v-if="!addresses.length && !loading"
      icon="addresses"
      size="md"
      :text="$t('pages.company.info.empty_states.no_addresses.title')"
      :description="$t('pages.company.info.empty_states.no_addresses.description')"
    >
      <template v-if="editable" #button>
        <VcButton prepend-icon="plus" @click="openAddOrUpdateCompanyAddressModal()">
          {{ $t("pages.company.info.buttons.add_new_address") }}
        </VcButton>
      </template>
    </VcEmptyView>

    <div v-else>
      <VcTable
        :columns="columns"
        :description="$t('pages.company.info.meta.table_description')"
        :items="addresses"
        :loading="loading"
        :page="page"
        :pages="pages"
        :sort="sort"
        bordered
        mobile-breakpoint="lg"
        mobile-cards
        @header-click="applySorting"
        @page-changed="onPageChange"
      >
        <template #mobile-item="{ item }">
          <CompanyAddressCard :address="item">
            <template #actions>
              <AddressDropdownMenu
                v-if="editable"
                :address="item"
                :aria-label="getMenuLabel(item)"
                compact
                @delete="openDeleteAddressModal(item)"
                @edit="openAddOrUpdateCompanyAddressModal(item)"
                @toggle-favorite="toggleFavoriteAddress(item.isFavorite, item.id)"
              />
            </template>
          </CompanyAddressCard>
        </template>

        <template #desktop-body>
          <tr v-for="address in addresses" :key="address.id" class="company-addresses__row">
            <td class="company-addresses__cell company-addresses__cell--favorite">
              <VcTooltip placement="bottom-start" width="max-content">
                <template #trigger>
                  <span class="company-addresses__favorite">
                    <VcIcon
                      :color="address.isFavorite ? 'primary' : '--color-neutral-400'"
                      name="whishlist"
                      size="md"
                      @click="toggleFavoriteAddress(address.isFavorite, address.id)"
                    />
                  </span>
                </template>

                <template #content>
                  {{
                    address.isFavorite
                      ? $t("pages.company.info.remove_from_favorites")
                      : $t("pages.company.info.add_to_favorites")
                  }}
                </template>
              </VcTooltip>
            </td>

            <td class="company-addresses__cell">
              <span>{{ address.line1 }}</span>

              <template v-if="address.city">, {{ address.city }}</template>

              <template v-if="address.regionName">, {{ address.regionName }}</template>
            </td>

            <td class="company-addresses__cell">
              {{ address.countryName }}
            </td>

            <td class="company-addresses__cell company-addresses__cell--center">
              {{ address.postalCode }}
            </td>

            <td class="company-addresses__cell">
              {{ address.description }}
            </td>

            <td
              class="company-addresses__cell"
              :class="{ 'company-addresses__cell--center': editable, 'company-addresses__cell--end': !editable }"
            >
              <VcChip v-if="address.isDefault" color="info" rounded size="sm" variant="outline-dark">
                <VcIcon name="apply" />
                {{ $t("pages.company.info.labels.default") }}
              </VcChip>
            </td>

            <td v-if="editable" class="company-addresses__cell company-addresses__cell--center">
              <AddressDropdownMenu
                :address="address"
                :aria-label="getMenuLabel(address)"
                class="company-addresses__menu"
                @delete="openDeleteAddressModal(address)"
                @edit="openAddOrUpdateCompanyAddressModal(address)"
                @toggle-favorite="toggleFavoriteAddress(address.isFavorite, address.id)"
              />
            </td>
          </tr>
        </template>
      </VcTable>
    </div>
  </VcWidget>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { AddressType } from "@/core/enums";
import { toCSV } from "@/core/utilities";
import { useModal } from "@/shared/modal";
import { useNotifications } from "@/shared/notification";
import { useCurrentOrganizationAddresses } from "../composables/useCurrentOrganizationAddresses";
import AddOrUpdateCompanyAddressModal from "./add-or-update-company-address-modal.vue";
import CompanyAddressCard from "./company-address-card.vue";
import type { MemberAddressType } from "@/core/api/graphql/types";
import type { ISortInfo } from "@/core/types";
import AddressDropdownMenu from "@/shared/account/components/address-dropdown-menu.vue";

interface IProps {
  organizationId: string;
  /** Lets the user add, change and delete the addresses. */
  editable?: boolean;
}

const props = defineProps<IProps>();

const ITEMS_PER_PAGE = 10;

const { t } = useI18n();
const {
  addresses,
  sort,
  page,
  pages,
  removeAddresses,
  addOrUpdateAddresses,
  addAddressToFavorite,
  removeAddressFromFavorite,
  loading,
} = useCurrentOrganizationAddresses(() => props.organizationId, ITEMS_PER_PAGE);
const { openModal } = useModal();
const notifications = useNotifications();

const columns = computed<VcTableColumnType[]>(() => {
  const result: VcTableColumnType[] = [
    {
      id: "isFavorite",
      sortable: false,
      classes: "company-addresses__column company-addresses__column--favorite",
    },
    {
      id: "line1",
      title: t("pages.company.info.labels.address"),
      sortable: true,
    },
    {
      id: "countryName",
      title: t("pages.company.info.labels.country"),
      classes: "company-addresses__column company-addresses__column--country",
    },
    {
      id: "postalCode",
      title: t("pages.company.info.labels.zip"),
      align: "center",
      classes: "company-addresses__column company-addresses__column--zip",
    },
    {
      id: "description",
      title: t("pages.company.info.labels.description"),
      sortable: true,
    },
    {
      id: "isDefault",
      title: t("pages.company.info.labels.default"),
      align: "center",
      classes: "company-addresses__column company-addresses__column--default",
    },
  ];

  if (props.editable) {
    result.push({
      id: "id",
      title: t("pages.company.info.labels.actions"),
      align: "center",
      classes: "company-addresses__column company-addresses__column--actions",
    });
  }

  return result;
});

function getMenuLabel(address: MemberAddressType): string {
  return t("common.labels.actions_for", { name: toCSV([address.line1, address.line2, address.city]) });
}

function onPageChange(newPage: number): void {
  window.scroll({ top: 0, behavior: "smooth" });
  page.value = newPage;
}

function applySorting(sortInfo: ISortInfo): void {
  sort.value = sortInfo;
  page.value = 1;
}

function openDeleteAddressModal(address: MemberAddressType): void {
  if (address.isDefault) {
    return;
  }

  const closeDeleteAddressModal = openModal({
    component: "VcConfirmationModal",
    props: {
      variant: "danger",
      loading,
      title: t("common.titles.delete_address"),
      text: t("common.messages.confirm_delete_address"),

      async onConfirm() {
        if (!props.organizationId) {
          return;
        }

        const previousPagesCount = pages.value;

        await removeAddresses([address]);

        notifications.success({
          text: t("common.messages.address_deletion_successful"),
          duration: 10000,
          single: true,
        });

        // Deleting the only address of the last page: go to the previous one.
        if (previousPagesCount > 1 && previousPagesCount === page.value && previousPagesCount > pages.value) {
          page.value -= 1;
        }

        closeDeleteAddressModal();
      },
    },
  });
}

function openAddOrUpdateCompanyAddressModal(address?: MemberAddressType): void {
  const closeAddOrUpdateAddressModal = openModal({
    component: AddOrUpdateCompanyAddressModal,
    props: {
      address,
      loading,
      async onResult(updatedAddress: MemberAddressType): Promise<void> {
        if (!props.organizationId) {
          return;
        }

        updatedAddress.addressType = AddressType.BillingAndShipping;

        await addOrUpdateAddresses([updatedAddress]);

        notifications.success({
          text: t("pages.company.info.address_saved_successful_message"),
          duration: 10000,
          single: true,
        });

        closeAddOrUpdateAddressModal();
      },
    },
  });
}

async function toggleFavoriteAddress(isFavoriteAddress: boolean, addressId?: string) {
  if (addressId) {
    if (isFavoriteAddress) {
      await removeAddressFromFavorite(addressId);
    } else {
      await addAddressToFavorite(addressId);
    }
  }
}
</script>

<style lang="scss">
.company-addresses {
  &__header {
    @apply mb-4 flex items-center justify-between gap-3;
  }

  &__add-label {
    &--short {
      @media (width >= theme("screens.sm")) {
        @apply hidden;
      }
    }

    &--full {
      @media (width < theme("screens.sm")) {
        @apply hidden;
      }
    }
  }

  &__column {
    &--favorite {
      @apply w-14;
    }

    &--country {
      @apply w-32;
    }

    &--zip,
    &--default {
      @apply w-28;
    }

    &--actions {
      @apply w-20;
    }
  }

  &__row {
    &:nth-child(even) {
      @apply bg-neutral-50;
    }
  }

  &__cell {
    @apply px-5 py-3;

    &--favorite {
      @apply px-4 text-center;
    }

    &--center {
      @apply text-center;
    }

    &--end {
      @apply text-end;
    }
  }

  // The icon inherits the cursor.
  &__favorite {
    @apply cursor-pointer;
  }

  &__menu {
    @apply inline-block;
  }
}
</style>
