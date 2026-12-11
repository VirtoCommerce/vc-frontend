<template>
  <VcPopover
    v-if="isMultiOrganization"
    class="organization-switcher"
    placement="bottom-end"
    :offset-options="20"
    role="dialog"
    :aria-label="$t('common.labels.organizations')"
    lazy
    shadow
    @toggle="onToggle"
  >
    <template #trigger="{ opened, triggerProps }">
      <HeaderPod
        ref="trigger"
        :opened="opened"
        :aria-label="triggerLabel"
        :title="organization?.name"
        data-test-id="organizations-button"
        v-bind="triggerProps"
      >
        <VcIcon :name="item.icon || 'briefcase-business'" size="sm" />
      </HeaderPod>
    </template>

    <template #content="{ close }">
      <div class="organization-switcher__panel">
        <OrganizationList :key="openCount" class="organization-switcher__list" @organization-selected="close" />
      </div>
    </template>
  </VcPopover>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useUser } from "@/shared/account/composables/useUser";
import { usePopoverEscape } from "@/shared/layout/composables/usePopoverEscape";
import HeaderPod from "./header-pod.vue";
import OrganizationList from "./organization-list.vue";
import type { ExtendedMenuLinkType } from "@/core/types";

interface IProps {
  item: ExtendedMenuLinkType;
}

const props = defineProps<IProps>();

const { t } = useI18n();
const { organization, isMultiOrganization } = useUser();

// VcPopover keeps closed content mounted: a new key per open refetches the list and drops the last switch error.
const openCount = ref(0);
const isOpen = ref(false);
const trigger = useTemplateRef<InstanceType<typeof HeaderPod>>("trigger");

usePopoverEscape(() => trigger.value?.$el as HTMLElement | undefined, isOpen);

// The pod shows only an icon: its name says what it opens and whose organization is current.
const triggerLabel = computed(() =>
  organization.value?.name
    ? t("shared.layout.header.organization_switcher.trigger_label", {
        title: props.item.title,
        name: organization.value.name,
      })
    : props.item.title,
);

function onToggle(opened: boolean): void {
  isOpen.value = opened;

  if (opened) {
    openCount.value++;
  }
}
</script>

<style lang="scss">
.organization-switcher {
  // Next to the account avatar before it: the two pods are a pair.
  @apply ms-2.5;

  --vc-popover-bg-color: var(--color-neutral-50);

  &__panel {
    // Clips the search strip and the rows to the popover's corners.
    @apply w-64 overflow-hidden rounded-[inherit] text-sm text-additional-950;
  }
}
</style>
