import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { useConfigurationStatus } from "./useConfigurationStatus";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({
  configuration: undefined as unknown as { value: Partial<ConfigurationSectionType>[] },
  selectedConfiguration: undefined as unknown as { value: Record<string, { selectedOptionTextValue?: string }> },
  hiddenSectionIds: new Set<string>(),
}));

vi.mock("./useConfigurableProduct", () => ({
  useConfigurableProduct: () => ({
    configuration: mocks.configuration,
    selectedConfiguration: mocks.selectedConfiguration,
    isSectionVisible: (sectionId: string) => !mocks.hiddenSectionIds.has(sectionId),
  }),
}));

function section(id: string, isRequired: boolean): Partial<ConfigurationSectionType> {
  return { id, isRequired };
}

describe("useConfigurationStatus", () => {
  beforeEach(() => {
    mocks.configuration = ref([]);
    mocks.selectedConfiguration = ref({});
    mocks.hiddenSectionIds = new Set();
  });

  it("is not ready without a configuration", () => {
    const { requiredLeftCount, isReady, hasSections } = useConfigurationStatus("product");

    expect(requiredLeftCount.value).toBe(0);
    expect(isReady.value).toBe(false);
    expect(hasSections.value).toBe(false);
  });

  it("counts the required sections that have no value", () => {
    mocks.configuration.value = [section("layers", true), section("filling", true), section("icing", false)];
    mocks.selectedConfiguration.value = { layers: { selectedOptionTextValue: "Chocolate" } };

    const { requiredLeftCount, isReady } = useConfigurationStatus("product");

    expect(requiredLeftCount.value).toBe(1);
    expect(isReady.value).toBe(false);
  });

  it("does not count required sections hidden by their dependency", () => {
    mocks.configuration.value = [section("layers", true), section("decoration", true)];
    mocks.selectedConfiguration.value = { layers: { selectedOptionTextValue: "Chocolate" } };
    mocks.hiddenSectionIds = new Set(["decoration"]);

    expect(useConfigurationStatus("product").requiredLeftCount.value).toBe(0);
  });

  it("is ready once every required section has a value", () => {
    mocks.configuration.value = [section("layers", true), section("icing", false)];
    mocks.selectedConfiguration.value = { layers: { selectedOptionTextValue: "Chocolate" } };

    expect(useConfigurationStatus("product").isReady.value).toBe(true);
  });
});
