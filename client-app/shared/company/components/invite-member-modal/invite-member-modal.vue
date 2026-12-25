<template>
  <VcModal
    ref="modalComponent"
    :title="$t('shared.account.invite_member_modal.title')"
    is-mobile-fullscreen
    dividers
    class="invite-member-modal"
  >
    <VcAlert
      v-if="commonErrors.length"
      color="danger"
      size="sm"
      variant="solid-light"
      class="invite-member-modal__alert"
    >
      <p v-for="error in commonErrors" :key="error">{{ error }}</p>
    </VcAlert>

    <VcAlert
      v-if="!roles.length && !rolesLoading"
      color="warning"
      size="sm"
      variant="solid-light"
      class="invite-member-modal__alert"
    >
      {{ $t("common.messages.no_company_roles_available") }}
    </VcAlert>

    <form class="invite-member-modal__form">
      <VcSelect
        v-model="roleId"
        :items="roles"
        :label="$t('shared.account.invite_member_modal.role_label')"
        :placeholder="$t('shared.account.invite_member_modal.role_placeholder')"
        :disabled="loading || rolesLoading || !roles.length"
        :error="!!errors.roleId"
        :message="errors.roleId"
        text-field="normalizedName"
        value-field="id"
        required
      />

      <VcTextarea
        v-model="emails"
        :label="$t('shared.account.invite_member_modal.emails_label')"
        :placeholder="$t('shared.account.invite_member_modal.emails_placeholder')"
        :disabled="loading"
        :message="errors.emails"
        :error="!!errors.emails"
        :rows="2"
        required
        @input="clearApiErrors"
      />

      <VcTextarea
        v-model="message"
        :label="$t('shared.account.invite_member_modal.message_label')"
        :placeholder="$t('common.placeholders.enter_value')"
        :disabled="loading"
        :max-length="1000"
        :message="errors.message"
        :error="!!errors.message"
        rows="3"
      />
    </form>

    <template #actions="{ close }">
      <VcButton :disabled="loading" color="secondary" variant="outline" @click="close">
        {{ $t("shared.account.invite_member_modal.cancel_button") }}
      </VcButton>

      <VcButton :disabled="!meta.valid" :loading="loading" @click="send">
        {{ $t("shared.account.invite_member_modal.send_button") }}
      </VcButton>
    </template>
  </VcModal>
</template>

<script setup lang="ts">
import { toTypedSchema } from "@vee-validate/yup";
import { useField, useForm } from "vee-validate";
import { computed, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { string } from "yup";
import { useErrorsTranslator } from "@/core/composables";
import { globals } from "@/core/globals";
import { useUser } from "@/shared/account";
import { useAssignableCompanyRoles } from "@/shared/company/composables/useAssignableCompanyRoles";
import { translateRoleName } from "@/shared/company/composables/useCompanyMemberRoles";
import { useNotifications } from "@/shared/notification";
import { VcModal } from "@/ui-kit/components";
import { getInvalidEmails, parseEmails, normalizeEmails } from "./emails";
import type { IdentityErrorInfoType } from "@/core/api/graphql/types";

interface IEmits {
  (e: "result", succeed: boolean): void;
}

const emit = defineEmits<IEmits>();

const MAX_INVITED_CONTACTS_COUNT = 200;
const MAX_EMAIL_LENGTH = 120;

const modalComponent = useTemplateRef<InstanceType<typeof VcModal>>("modalComponent");
const loading = ref(false);
const commonErrors = ref<string[]>([]);

const { t, te } = useI18n();
const { organization, inviteUser } = useUser();
const router = useRouter();
const notifications = useNotifications();
const { translate } = useErrorsTranslator<IdentityErrorInfoType>("identity_error");

const { roles: assignableRoles, loading: rolesLoading } = useAssignableCompanyRoles(organization.value!.id);
const roles = computed(() =>
  assignableRoles.value.map((role) => ({
    ...role,
    normalizedName: translateRoleName(t, te, role),
  })),
);

const { errors, meta, handleSubmit } = useForm({
  initialValues: {
    roleId: roles.value[0]?.id ?? "",
    message: "",
    emails: "",
  },
});

const { value: roleId } = useField<string>("roleId", toTypedSchema(string().required()));

// Roles load asynchronously, so the initialValues default above usually can't fire in time.
watch(assignableRoles, (loadedRoles) => {
  if (!roleId.value && loadedRoles.length) {
    roleId.value = loadedRoles[0].id;
  }
});
const { value: message } = useField<string>("message", toTypedSchema(string().max(1000)));
const { value: emails } = useField<string>(
  "emails",
  toTypedSchema(
    string()
      .required()
      .test(
        "emails-quantity",
        t("shared.account.invite_member_modal.emails_quantity_exceeded", { maxValue: MAX_INVITED_CONTACTS_COUNT }),
        (value) => {
          const emailAddresses = parseEmails(value);
          return emailAddresses.length <= MAX_INVITED_CONTACTS_COUNT;
        },
      )
      .test(
        "email-length",
        t("shared.account.invite_member_modal.email_length_exceeded", { maxValue: MAX_EMAIL_LENGTH }),
        (value) => {
          const emailAddresses = parseEmails(value);
          return emailAddresses.every((emailAddress) => emailAddress.value.length <= MAX_EMAIL_LENGTH);
        },
      )
      .test(
        "every-valid",
        ({ value }) =>
          t("shared.account.invite_member_modal.invalid_emails", {
            invalidEmails: getInvalidEmails(parseEmails(value as string)),
          }),
        (value) => parseEmails(value).every((el) => el.isValid),
      ),
  ),
);

const send = handleSubmit(async (data) => {
  const { storeId } = globals;

  commonErrors.value = [];
  loading.value = true;

  const result = await inviteUser({
    storeId,
    urlSuffix: router.resolve({ name: "ConfirmInvitation" }).path,
    organizationId: organization.value!.id,
    roleIds: [data.roleId],
    emails: normalizeEmails(parseEmails(data.emails)),
    message: data.message.trim(),
  });

  loading.value = false;

  if (result.succeeded) {
    emit("result", true);

    modalComponent.value?.close();

    notifications.success({
      text: t("shared.account.invite_member_modal.invite_successfully_text"),
      duration: 10000,
      single: true,
    });
  } else if (result.errors?.length) {
    result.errors.forEach((error) => {
      // Excluding some types of errors. Example: because email is a `UserName` (login)
      if (error.code === "DuplicateUserName") {
        return;
      }

      const errorDescription = translate(error);

      if (errorDescription) {
        commonErrors.value.push(errorDescription);
      }
    });
  }
});

function clearApiErrors(): void {
  commonErrors.value = [];
}
</script>

<style lang="scss">
.invite-member-modal {
  &__alert {
    @apply mb-4;
  }

  &__form {
    @apply space-y-4;
  }
}
</style>
