import { computed } from "vue";
import { useWhiteLabeling } from "@/core/composables";

/**
 * @deprecated Use `AppLogo` (`@/shared/layout`): it picks the image by the colour the footer paints, which a preset or
 * a design may make light.
 */
export function useFooterLogo() {
  const { logoUrl, darkLogoUrl } = useWhiteLabeling();

  const footerLogoUrl = computed(() => darkLogoUrl.value ?? logoUrl.value);

  return { footerLogoUrl };
}
