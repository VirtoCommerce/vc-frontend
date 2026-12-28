<template>
  <VcItemCard
    class="member-card"
    :title="contact.fullName"
    :initials="initials"
    :description="contact.extended.emails[0]"
    :meta="meta"
  >
    <template #actions>
      <slot name="actions" :title="contact.fullName" />
    </template>

    <template #status>
      <MemberStatus :status="status" chip />
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { getInitials, toCSV } from "@/core/utilities";
import { isInvitedContact } from "../utils";
import MemberStatus from "./member-status.vue";
import type { ExtendedContactType } from "../types";

interface IProps {
  contact: ExtendedContactType;
  /** The status to show; the page derives it from the contact's own and organization status. */
  status?: string;
}

const props = defineProps<IProps>();

defineSlots<{
  /** The member menu. `title` is the card's title. */
  actions?: (scope: { title: string }) => unknown;
}>();

const { t } = useI18n();

const initials = computed(() => {
  const { firstName, lastName, fullName } = props.contact;

  // The full name of an invited member is the "Invite sent" text.
  return getInitials({
    firstName,
    lastName,
    fullName: isInvitedContact(props.contact) ? toCSV([firstName, lastName], " ") : fullName,
  });
});

const meta = computed<VcItemCardMetaType[]>(() => [
  {
    icon: "shield-check",
    hiddenLabel: t("pages.company.members.content_header.role"),
    text: toCSV(props.contact.extended.roles.map((role) => role.name)),
  },
]);
</script>
