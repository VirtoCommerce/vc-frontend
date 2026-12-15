import { computed } from "vue";
import { useWhiteLabeling } from "@/core/composables";

export function useFooterLogo() {
  const { logoUrl, darkLogoUrl } = useWhiteLabeling();

  const footerLogoUrl = computed(() => darkLogoUrl.value ?? logoUrl.value);

  return { footerLogoUrl };
}
