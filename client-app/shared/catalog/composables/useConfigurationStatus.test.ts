import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { useConfigurationStatus } from "./useConfigurationStatus";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({
  configuration: undefined as unknown as { value: Partial<ConfigurationSectionType>[] },
  validSectionIds: new Set<string>(),
  hiddenSectionIds: new Set<string>(),
}));

vi.mock("./useConfigurableProduct", () => ({
  useConfigurableProduct: () => ({
    configuration: mocks.configuration,
    isSectionVisible: (sectionId: string) => !mocks.hiddenSectionIds.has(sectionId),
    isSectionValueValid: (sectionId: string) => mocks.validSectionIds.has(sectionId),
  }),
}));

function section(id: string, isRequired: boolean): Partial<ConfigurationSectionType> {
  return { id, isRequired };
}

describe("useConfigurationStatus", () => {
  beforeEach(() => {
    mocks.configuration = ref([]);
    mocks.validSectionIds = new Set();
    mocks.hiddenSectionIds = new Set();
  });

  it("counts nothing without a configuration", () => {
    expect(useConfigurationStatus("product").requiredLeftCount.value).toBe(0);
  });

  it("counts the required sections whose value does not pass the add-to-cart check", () => {
    mocks.configuration.value = [section("layers", true), section("filling", true), section("icing", false)];
    mocks.validSectionIds = new Set(["layers"]);

    expect(useConfigurationStatus("product").requiredLeftCount.value).toBe(1);
  });

  it("does not count required sections hidden by their dependency", () => {
    mocks.configuration.value = [section("layers", true), section("decoration", true)];
    mocks.validSectionIds = new Set(["layers"]);
    mocks.hiddenSectionIds = new Set(["decoration"]);

    expect(useConfigurationStatus("product").requiredLeftCount.value).toBe(0);
  });

  it("counts nothing once every visible required section is valid", () => {
    mocks.configuration.value = [section("layers", true), section("icing", false)];
    mocks.validSectionIds = new Set(["layers"]);

    expect(useConfigurationStatus("product").requiredLeftCount.value).toBe(0);
  });
});
