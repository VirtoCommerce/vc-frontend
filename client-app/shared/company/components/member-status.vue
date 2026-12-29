<template>
  <VcChip v-if="chip" class="member-status" :color="memberStatus.color" variant="outline" size="sm" rounded>
    {{ $t(memberStatus.label) }}
  </VcChip>

  <VcTooltip v-else class="member-status member-status--icon" width="max-content">
    <template #trigger>
      <VcImage width="20" height="20" :src="memberStatus.icon" :alt="$t(memberStatus.label)" />
    </template>

    <template #content>
      {{ $t(memberStatus.label) }}
    </template>
  </VcTooltip>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { ContactStatus } from "../types";

interface IProps {
  status?: string;
  /** A text chip for a mobile card. Without it: an icon with a tooltip. */
  chip?: boolean;
}

interface IMemberStatus {
  icon: string;
  label: string;
  color: VcChipColorType;
}

const props = defineProps<IProps>();

const INACTIVE: IMemberStatus = {
  icon: "status-inactive.svg",
  label: "pages.company.members.statuses.inactive",
  color: "neutral",
};

const STATUSES: Record<string, IMemberStatus | undefined> = {
  [ContactStatus.Approved]: {
    icon: "status-active.svg",
    label: "pages.company.members.statuses.active",
    color: "success",
  },
  [ContactStatus.Invited]: {
    icon: "status-invited.svg",
    label: "pages.company.members.statuses.invited",
    color: "info",
  },
  [ContactStatus.Locked]: {
    icon: "status-blocked.svg",
    label: "pages.company.members.statuses.blocked",
    color: "danger",
  },
};

const memberStatus = computed(() => STATUSES[props.status ?? ""] ?? INACTIVE);
</script>

<style lang="scss">
.member-status {
  &--icon {
    @apply inline-block;
  }
}
</style>
