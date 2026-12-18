<template>
  <section
    :id="getConfigurationSectionElementId(section.id)"
    class="configuration-section"
    :class="{
      'configuration-section--selected': selected,
      'configuration-section--highlighted': highlighted,
    }"
    tabindex="-1"
    :aria-labelledby="titleId"
    data-test-id="section"
  >
    <div class="configuration-section__head">
      <span class="configuration-section__number" aria-hidden="true" data-test-id="section-number">{{ number }}</span>

      <VcTypography :id="titleId" tag="h3" class="configuration-section__title" data-test-id="section-title">
        {{ section.name }}
      </VcTypography>

      <VcBadge
        v-if="section.isRequired"
        class="configuration-section__required"
        size="xs"
        variant="soft"
        rounded
        data-test-id="section-required-badge"
      >
        {{ $t("shared.catalog.product_details.product_configuration.section.required") }}
      </VcBadge>

      <span v-if="optionsCount" class="configuration-section__count" data-test-id="section-options-count">
        {{
          $t(
            "shared.catalog.product_details.product_configuration.section.options_count",
            { count: optionsCount },
            optionsCount,
          )
        }}
      </span>
    </div>

    <p v-if="section.description" class="configuration-section__description" data-test-id="section-description">
      {{ section.description }}
    </p>

    <p v-if="error" class="configuration-section__error" role="alert" data-test-id="section-error">
      {{ error }}
    </p>

    <div class="configuration-section__body">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import { getConfigurationSectionElementId } from "@/shared/catalog/composables";
import { useComponentId } from "@/ui-kit/composables";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";
import type { DeepReadonly } from "vue";

interface IProps {
  section: DeepReadonly<ConfigurationSectionType>;
  number: number;
  /** A choice exists: the number circle is filled. */
  selected?: boolean;
  error?: string;
  highlighted?: boolean;
  /** When set, the head shows how many options the section has. */
  optionsCount?: number;
}

defineProps<IProps>();

const titleId = useComponentId("configuration-section-title");
</script>

<style lang="scss">
.configuration-section {
  $selected: "";

  --number-size: theme("spacing.6");
  --gap: theme("spacing[2.5]");
  --indent: calc(var(--number-size) + var(--gap));

  @apply flex flex-col gap-3 py-7;

  @media (prefers-reduced-motion: no-preference) {
    transition:
      background-color 0.3s,
      box-shadow 0.3s;
  }

  &:first-child {
    @apply pt-0;
  }

  &:last-child {
    @apply pb-0;
  }

  &--selected {
    $selected: &;
  }

  &--highlighted {
    @apply rounded-[--vc-radius] bg-primary-50;

    box-shadow: 0 0 0 theme("spacing.2") var(--color-primary-50);
  }

  &__head {
    @apply flex flex-wrap items-center gap-x-[--gap] gap-y-1 min-h-[--number-size];
  }

  &__number {
    @apply flex flex-none items-center justify-center size-[--number-size] rounded-full border-2 border-neutral-500 bg-additional-50 text-xs/none font-bold text-neutral-800;

    #{$selected} & {
      @apply border-secondary-500;

      background-color: var(--color-vc-background-soft-secondary, var(--color-secondary-100));
      color: var(--color-vc-text-soft-secondary, var(--color-secondary-800));
    }
  }

  &__title {
    --vc-typography-text-transform: none;
    --vc-typography-font-size: theme("fontSize.lg");

    @apply min-w-0 break-words;
  }

  &__count {
    @apply text-sm text-neutral-600;
  }

  &__description {
    @apply ps-[--indent] max-w-3xl text-sm text-neutral-600;
  }

  &__error {
    @apply ps-[--indent] text-sm text-danger-700;
  }

  &__body {
    @apply ps-[--indent];
  }
}
</style>
