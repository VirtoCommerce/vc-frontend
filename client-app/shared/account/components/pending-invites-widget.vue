<template>
  <VcWidget
    v-if="pendingInvites.length"
    :title="$t('shared.account.pending_invites_widget.title')"
    class="pending-invites-widget"
  >
    <template #default-container>
      <ul class="pending-invites-widget__list">
        <PendingInvite
          v-for="invite in pendingInvites"
          :key="invite.id"
          :name="invite.name"
          :disabled="!!processingOrgId || loading"
          :loading="processingOrgId === invite.id"
          @accept="accept(invite.id)"
          @reject="reject(invite.id)"
        />
      </ul>
    </template>
  </VcWidget>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useUserPendingInvites } from "@/shared/account/composables/useUserPendingInvites";
import { useNotifications } from "@/shared/notification";
import PendingInvite from "./pending-invite.vue";

const { t } = useI18n();
const notifications = useNotifications();
const { pendingInvites, loading, acceptInvite, rejectInvite } = useUserPendingInvites();

// `loading` from the composable is shared across every pending invite — track which row is
// actually being acted on separately, so accepting one invite doesn't spin every row's buttons.
const processingOrgId = ref<string | null>(null);

async function accept(organizationId: string): Promise<void> {
  processingOrgId.value = organizationId;

  try {
    await acceptInvite(organizationId);

    notifications.success({
      text: t("shared.account.pending_invites_widget.invite_accepted"),
      duration: 10000,
      single: true,
    });
  } catch {
    notifications.error({
      text: t("shared.account.pending_invites_widget.action_failed"),
      duration: 5000,
      single: true,
    });
  } finally {
    processingOrgId.value = null;
  }
}

async function reject(organizationId: string): Promise<void> {
  processingOrgId.value = organizationId;

  try {
    await rejectInvite(organizationId);

    notifications.success({
      text: t("shared.account.pending_invites_widget.invite_rejected"),
      duration: 10000,
      single: true,
    });
  } catch {
    notifications.error({
      text: t("shared.account.pending_invites_widget.action_failed"),
      duration: 5000,
      single: true,
    });
  } finally {
    processingOrgId.value = null;
  }
}
</script>

<style lang="scss">
.pending-invites-widget {
  &__list {
    @apply divide-y px-[--p-x] pb-5 pt-4;
  }
}
</style>
