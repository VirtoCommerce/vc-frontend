<template>
  <VcWidget
    class="product-configuration"
    prepend-icon="adjustments"
    :title="$t('shared.catalog.product_details.product_configuration.title')"
    size="lg"
  >
    <div id="product-configuration-anchor" />

    <div class="product-configuration__sections">
      <ConfigurationSection
        v-for="(section, index) in visibleSections"
        :key="section.id"
        :section="section"
        :number="index + 1"
        :selected="hasSelectedOption(section.id)"
        :value-text="selectedConfiguration?.[section.id]?.selectedOptionTextValue"
        :error="validationErrors.get(section.id)"
        :highlighted="highlightedSectionId === section.id"
        :options-count="isLongList(section) ? section.options?.length : undefined"
      >
        <template v-if="section.type === CONFIGURABLE_SECTION_TYPES.product">
          <OptionsList
            v-if="isLongList(section)"
            :section="section"
            :section-name="section.id"
            :model-value="selectedConfiguration[section.id]?.productId"
            @select="selectProduct(section, $event)"
          />

          <OptionsTiles
            v-else
            :section="section"
            :section-name="section.id"
            :model-value="selectedConfiguration[section.id]?.productId"
            @select="selectProduct(section, $event)"
          />
        </template>

        <SectionTextFieldset
          v-else-if="section.type === CONFIGURABLE_SECTION_TYPES.text"
          data-test-id="text-option"
          :section="section"
          :initial-value="selectedConfiguration[section.id]?.selectedOptionTextValue"
          @update="
            selectSectionValue({
              sectionId: section.id,
              customText: $event,
              type: section.type,
            })
          "
        />

        <OptionFile
          v-else-if="section.type === CONFIGURABLE_SECTION_TYPES.file"
          :is-required="section.isRequired"
          :name="section.id"
          :value="selectedConfiguration[section.id]?.files"
          @input="
            selectSectionValue({
              sectionId: section.id,
              files: $event,
              type: section.type,
            })
          "
          @remove-files="
            selectSectionValue({
              sectionId: section.id,
              files: $event,
              type: section.type,
            })
          "
        />
      </ConfigurationSection>
    </div>
  </VcWidget>
</template>

<script setup lang="ts">
import { useTimeoutFn } from "@vueuse/core";
import { computed, nextTick, ref, toRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { onBeforeRouteLeave, onBeforeRouteUpdate } from "vue-router";
import {
  getConfigurationSectionElementId,
  useConfigurableLineItemId,
  useConfigurableProduct,
  useConfigurationSectionNavigation,
} from "@/shared/catalog/composables";
import {
  CONFIGURABLE_SECTION_TYPES,
  CONFIGURATION_OPTIONS_LIST_THRESHOLD,
} from "@/shared/catalog/constants/configurableProducts";
import { SaveChangesModal } from "@/shared/common";
import { useModal } from "@/shared/modal";
import { useNotifications } from "@/shared/notification";
import ConfigurationSection from "./configuration-section.vue";
import OptionFile from "./option-file.vue";
import OptionsList from "./options-list.vue";
import OptionsTiles from "./options-tiles.vue";
import SectionTextFieldset from "./section-text-fieldset.vue";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";
import type { LocalConfigurationItemType } from "@/shared/catalog/types";
import type { DeepReadonly } from "vue";

const props = defineProps<IProps>();

const { configurableLineItemId } = useConfigurableLineItemId();
const NOTIFICATIONS_GROUP = "product-configuration";

interface IProps {
  configuration: DeepReadonly<ConfigurationSectionType[]>;
  productId: string;
  initialConfiguration?: LocalConfigurationItemType[];
}

const initialConfiguration = toRef(props, "initialConfiguration");
const configurableProductId = toRef(props, "productId");

const { t } = useI18n();
const {
  fetchProductConfiguration,
  selectSectionValue,
  selectedConfiguration,
  selectedConfigurationInput,
  isConfigurationChanged,
  validateSections,
  changeCartConfiguredItem,
  validationErrors,
  isRequiredConfigurationComplete,
  loading: isDataUpdating,
  updateWithPreselectedValues,
  isSectionVisible,
} = useConfigurableProduct(configurableProductId.value);

const { openModal } = useModal();
const notifications = useNotifications();
const { onNavigateToSection } = useConfigurationSectionNavigation();

const HIGHLIGHT_DURATION_MS = 1600;

const highlightedSectionId = ref<string>();
const { start: startHighlightTimer } = useTimeoutFn(
  () => {
    highlightedSectionId.value = undefined;
  },
  HIGHLIGHT_DURATION_MS,
  { immediate: false },
);

const visibleSections = computed(() => props.configuration.filter((section) => isSectionVisible(section.id)));

onNavigateToSection(async (sectionId) => {
  await nextTick();

  const sectionElement = document.getElementById(getConfigurationSectionElementId(sectionId));
  if (!sectionElement) {
    return;
  }

  highlightedSectionId.value = sectionId;
  startHighlightTimer();

  sectionElement.scrollIntoView({ behavior: "smooth", block: "start" });
  sectionElement.focus({ preventScroll: true });
});

function isLongList(section: DeepReadonly<ConfigurationSectionType>) {
  return (
    section.type === CONFIGURABLE_SECTION_TYPES.product &&
    (section.options?.length ?? 0) >= CONFIGURATION_OPTIONS_LIST_THRESHOLD
  );
}

function selectProduct(section: DeepReadonly<ConfigurationSectionType>, productId?: string) {
  if (!productId) {
    selectSectionValue({ sectionId: section.id, type: section.type });
    return;
  }

  const option = section.options?.find((item) => item.product?.id === productId);

  selectSectionValue({
    sectionId: section.id,
    productId,
    quantity: option?.quantity ?? 1,
    type: section.type,
  });
}

watch(
  initialConfiguration,
  async () => {
    await nextTick();
    updateWithPreselectedValues(initialConfiguration.value);
  },
  { immediate: true },
);

watch(configurableLineItemId, (newValue, oldValue) => {
  if (!newValue && oldValue) {
    void fetchProductConfiguration();
  }
});

watch(
  () => [isConfigurationChanged.value, isRequiredConfigurationComplete.value, isDataUpdating.value],
  ([isChanged, isConfigurationValid, isUpdating]) => {
    if (isChanged && configurableLineItemId.value && isConfigurationValid && !isUpdating) {
      notifications.info({
        text: t("shared.catalog.product_details.product_configuration.changed_notification"),
        singleInGroup: true,
        group: NOTIFICATIONS_GROUP,
        button: {
          text: t("common.buttons.save"),
          color: "accent",
          clickHandler() {
            void changeCartConfiguredItem(configurableLineItemId.value!, undefined, selectedConfigurationInput.value);
          },
        },
      });
    } else {
      notifications.clear(NOTIFICATIONS_GROUP);
    }
  },
);

function hasSelectedOption(sectionId: string) {
  return !!selectedConfiguration.value?.[sectionId]?.selectedOptionTextValue;
}

async function canChangeRoute(): Promise<boolean> {
  if (!configurableLineItemId.value) {
    return true;
  }
  if (!isConfigurationChanged.value) {
    return true;
  }
  return await openSaveChangesModal();
}

onBeforeRouteLeave(canChangeRoute);
onBeforeRouteUpdate(canChangeRoute);

async function openSaveChangesModal(): Promise<boolean> {
  notifications.clear(NOTIFICATIONS_GROUP);
  return await new Promise<boolean>((resolve) => {
    const closeModal = openModal({
      component: SaveChangesModal,
      props: {
        title: t("common.titles.save_changes"),
        message: t("shared.catalog.product_details.product_configuration.changed_confirmation"),
        onConfirm: async () => {
          closeModal();
          if (!validateSections()) {
            notifications.error({
              text: t("shared.catalog.product_details.product_configuration.check_your_configuration"),
              singleInGroup: true,
              group: NOTIFICATIONS_GROUP,
            });
            return;
          }
          if (configurableLineItemId.value) {
            await changeCartConfiguredItem(configurableLineItemId.value, undefined, selectedConfigurationInput.value);
          }
          resolve(true);
        },
        onClose: () => {
          resolve(true);
        },
      },
    });
  });
}
</script>

<style lang="scss">
.product-configuration {
  &__sections {
    @apply flex flex-col;
  }
}
</style>
