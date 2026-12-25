import { computed } from "vue";
import { useConfigurableProduct } from "./useConfigurableProduct";

export function useConfigurationStatus(productId: string) {
  const { configuration, isSectionVisible, isSectionValueValid } = useConfigurableProduct(productId);

  const requiredLeftCount = computed(
    () =>
      configuration.value.filter(
        (section) => section.isRequired && isSectionVisible(section.id) && !isSectionValueValid(section.id),
      ).length,
  );

  return { requiredLeftCount };
}
