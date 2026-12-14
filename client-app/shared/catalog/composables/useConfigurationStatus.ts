import { computed } from "vue";
import { useConfigurableProduct } from "./useConfigurableProduct";

export function useConfigurationStatus(productId: string) {
  const { configuration, selectedConfiguration, isSectionVisible } = useConfigurableProduct(productId);

  const requiredLeftCount = computed(
    () =>
      configuration.value.filter(
        (section) =>
          section.isRequired &&
          isSectionVisible(section.id) &&
          !selectedConfiguration.value?.[section.id]?.selectedOptionTextValue,
      ).length,
  );

  const hasSections = computed(() => configuration.value.length > 0);
  const isReady = computed(() => hasSections.value && requiredLeftCount.value === 0);

  return { requiredLeftCount, isReady, hasSections };
}
