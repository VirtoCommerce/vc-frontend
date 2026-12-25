<template>
  <VcWidget
    v-if="pendingInvites.length"
    :title="$t('shared.account.pending_invites_widget.title')"
    class="pending-invites-widget"
  >
    <template #default-container>
      <ul class="pending-invites-widget__list">
        <li v-for="invite in pendingInvites" :key="invite.id" class="pending-invites-widget__invite">
          <span class="pending-invites-widget__name">{{ invite.name }}</span>

          <div class="pending-invites-widget__actions">
            <VcButton
              size="sm"
              variant="outline"
              color="secondary"
              :aria-label="`${$t('shared.account.pending_invites_widget.reject_button')} ${invite.name}`"
              :disabled="!!processingOrgId || loading"
              :loading="processingOrgId === invite.id"
              @click="reject(invite.id)"
            >
              {{ $t("shared.account.pending_invites_widget.reject_button") }}
            </VcButton>

            <VcButton
              size="sm"
              :aria-label="`${$t('shared.account.pending_invites_widget.accept_button')} ${invite.name}`"
              :disabled="!!processingOrgId || loading"
              :loading="processingOrgId === invite.id"
              @click="accept(invite.id)"
            >
              {{ $t("shared.account.pending_invites_widget.accept_button") }}
            </VcButton>
          </div>
        </li>
      </ul>
    </template>
  </VcWidget>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useUserPendingInvites } from "@/shared/account/composables/useUserPendingInvites";
import { useNotifications } from "@/shared/notification";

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

  &__invite {
    @apply flex flex-col items-start gap-3 py-3;

    &:first-child {
      @apply pt-0;
    }

    &:last-child {
      @apply pb-0;
    }

    @media (width >= theme("screens.sm")) {
      @apply flex-row items-center justify-between;
    }
  }

  &__name {
    @apply font-bold;
  }

  &__actions {
    @apply flex gap-2;
  }
}
</style>
