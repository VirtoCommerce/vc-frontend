<template>
  <div class="addresses">
    <!-- Title block -->
    <div class="addresses__header">
      <VcTypography tag="h1">
        {{ $t("common.titles.addresses") }}
      </VcTypography>

      <VcButton
        v-if="addresses.length"
        size="sm"
        variant="outline"
        prepend-icon="plus"
        @click="openAddOrUpdateAddressModal()"
      >
        <span class="addresses__add-label addresses__add-label--short">{{ $t("common.buttons.add_new") }}</span>

        <span class="addresses__add-label addresses__add-label--full">{{ $t("common.buttons.add_new_address") }}</span>
      </VcButton>
    </div>

    <VcEmptyView
      v-if="!addresses.length && !addressesLoading"
      icon="addresses"
      :text="$t('common.messages.empty_states.no_addresses.title')"
      :description="$t('common.messages.empty_states.no_addresses.description')"
    >
      <template #button>
        <VcButton prepend-icon="plus" @click="openAddOrUpdateAddressModal()">
          {{ $t("common.buttons.add_new_address") }}
        </VcButton>
      </template>
    </VcEmptyView>

    <VcWidget v-else size="lg" seamless-below="lg">
      <template #default-container>
        <!-- View Table -->
        <VcTable
          :loading="addressesLoading"
          :columns="columns"
          :sort="sort"
          :items="addresses"
          :pages="pages"
          :page="page"
          :description="$t('pages.account.addresses.meta.table_description')"
          mobile-breakpoint="lg"
          mobile-cards
          @page-changed="onPageChange"
          @header-click="applySorting"
        >
          <template #mobile-item="{ item }">
            <AddressCard :address="item">
              <template #actions>
                <AddressDropdownMenu
                  :address="item"
                  :aria-label="getMenuLabel(item)"
                  compact
                  @edit="openAddOrUpdateAddressModal(item)"
                  @delete="removeAddress(item)"
                />
              </template>
            </AddressCard>
          </template>

          <template #desktop-body>
            <tr v-for="address in addresses" :key="address.id" class="addresses__row">
              <td class="addresses__cell addresses__cell--text">{{ address.firstName }} {{ address.lastName }}</td>

              <td class="addresses__cell addresses__cell--text">
                {{ address.countryCode }} {{ address.regionName }} {{ address.city }} {{ address.line1 }}
                {{ address.postalCode }}
              </td>

              <td class="addresses__cell addresses__cell--text">
                {{ address.phone }}
              </td>

              <td class="addresses__cell addresses__cell--text">
                {{ address.email }}
              </td>

              <td class="addresses__cell addresses__cell--actions">
                <AddressDropdownMenu
                  class="addresses__menu"
                  :address="address"
                  :aria-label="getMenuLabel(address)"
                  @edit="openAddOrUpdateAddressModal(address)"
                  @delete="removeAddress(address)"
                />
              </td>
            </tr>
          </template>
        </VcTable>
      </template>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { useCountries, usePageHead } from "@/core/composables";
import { AddressType } from "@/core/enums";
import { getAddressee, toCSV } from "@/core/utilities";
import { AddressCard, AddressDropdownMenu, useCustomerAddresses } from "@/shared/account";
import { ADDRESS_FORM_FIELD_NAMES, useFieldErrors } from "@/shared/common";
import { useModal } from "@/shared/modal";
import { useNotifications } from "@/shared/notification";
import type { MemberAddressFieldsFragment } from "@/core/api/graphql/types";
import AddOrUpdateAddressModal from "@/shared/account/components/add-or-update-address-modal.vue";

// The page saves one address, so the server names its fields addresses[0].<name>
const ADDRESS_FIELD_PREFIX = "addresses[0].";

const { t } = useI18n();
const { countries, loadCountries } = useCountries();
const {
  loading: addressesLoading,
  sort,
  page,
  pages,
  addresses,
  removeAddresses,
  addOrUpdateAddresses,
} = useCustomerAddresses();
const { openModal, closeModal } = useModal();
const notifications = useNotifications();
const { showSaveErrors } = useFieldErrors();

usePageHead({
  title: t("pages.account.addresses.meta.title"),
});

const columns = computed<VcTableColumnType[]>(() => [
  {
    id: "firstName",
    title: t("common.labels.recipient_name"),
    sortable: true,
  },
  {
    id: "countryCode",
    title: t("common.labels.address"),
    sortable: true,
  },
  {
    id: "phone",
    title: t("common.labels.phone"),
    sortable: true,
  },
  {
    id: "email",
    title: t("common.labels.email"),
    sortable: true,
  },
]);

// With the street: a recipient can have several addresses. Without a person the recipient is the address's name, and
// the address form saves `line1` in it.
function getMenuLabel(address: MemberAddressFieldsFragment): string {
  const recipient = getAddressee(address);
  const line1 = address.line1 && recipient.includes(address.line1) ? undefined : address.line1;

  return t("common.labels.actions_for", { name: toCSV([recipient, line1, address.line2]) });
}

function onPageChange(newPage: number): void {
  window.scroll({ top: 0, behavior: "smooth" });
  page.value = newPage;
}

function openAddOrUpdateAddressModal(address?: MemberAddressFieldsFragment): void {
  const serverErrors = ref<Record<string, string>>();
  // Disabled while saving, so the server's messages land on the values it rejected
  const saving = ref(false);

  openModal({
    component: AddOrUpdateAddressModal,
    props: {
      address,
      loading: computed(() => addressesLoading.value || saving.value),
      serverErrors,

      async onResult(updatedAddress: MemberAddressFieldsFragment) {
        saving.value = true;

        try {
          await addOrUpdateAddresses(
            [{ ...updatedAddress, addressType: AddressType.BillingAndShipping }],
            SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
          );
        } catch (e) {
          serverErrors.value = showSaveErrors(e, ADDRESS_FORM_FIELD_NAMES, ADDRESS_FIELD_PREFIX);
          return;
        } finally {
          saving.value = false;
        }

        closeModal();
      },
    },
  });
}

function applySorting(sortInfo: VcTableSortInfoType): void {
  sort.value = sortInfo;
  page.value = 1;
}

function removeAddress(address: MemberAddressFieldsFragment): void {
  const closeDeleteAddressModal = openModal({
    component: "VcConfirmationModal",
    props: {
      variant: "danger",
      loading: addressesLoading,
      title: t("common.titles.delete_address"),
      text: t("common.messages.confirm_delete_address"),

      async onConfirm() {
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

onMounted(async () => {
  if (!countries.value.length) {
    await loadCountries();
  }
});
</script>

<style lang="scss">
.addresses {
  &__header {
    @apply flex items-center justify-between;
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

  &__row {
    &:nth-child(even) {
      @apply bg-neutral-50;
    }
  }

  &__cell {
    @apply p-5;

    &--text {
      @apply overflow-hidden text-ellipsis;
    }

    &--actions {
      @apply text-end;
    }
  }

  &__menu {
    @apply inline-block;
  }
}
</style>
