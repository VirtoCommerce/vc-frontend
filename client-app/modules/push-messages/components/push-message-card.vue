<template>
  <div class="push-message-card" :class="{ 'push-message-card--unread': !pushMessage.isRead }">
    <VcItemCard :meta="meta" @click="onCardClick">
      <template #prepend>
        <VcBadge :color="pushMessage.isRead ? 'neutral' : 'accent'" size="xs" rounded />

        <span v-if="!pushMessage.isRead" class="push-message-card__state">{{ $t("push_messages.unread") }}</span>
      </template>

      <template #title>
        <div class="push-message-card__message">
          <VcMarkdownRender :src="pushMessage.shortMessage" />
        </div>
      </template>

      <template #actions>
        <VcActionMenu :aria-label="$t('common.labels.actions_for', { name: plainMessage || date })">
          <VcMenuItem color="secondary" nowrap data-test-id="push-message-toggle-read-item" @click="toggleRead">
            <VcIcon :name="pushMessage.isRead ? 'mail' : 'mail-open'" />

            <span>{{
              pushMessage.isRead ? $t("push_messages.mark_as_unread") : $t("push_messages.mark_as_read")
            }}</span>
          </VcMenuItem>
        </VcActionMenu>
      </template>
    </VcItemCard>
  </div>
</template>

<script setup lang="ts">
import { marked } from "marked";
import { computed, toRef } from "vue";
import { useI18n } from "vue-i18n";
import { usePushMessage } from "../composables/usePushMessage";
import type { PushMessageType } from "../types";

interface IProps {
  pushMessage: PushMessageType;
}

const props = defineProps<IProps>();

const LINE_SELECTOR = "br, p, div, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, pre";

const { d } = useI18n();
const { toggleRead } = usePushMessage(toRef(props, "pushMessage"));

// A tap anywhere toggles the message, as in the desktop row; from the keyboard the menu does it.
function onCardClick(event: MouseEvent): void {
  if (!(event.target as Element).closest("button")) {
    void toggleRead();
  }
}

const date = computed(() => d(props.pushMessage.createdDate, { key: "long", second: undefined }));

const meta = computed<VcItemCardMetaType[]>(() => [{ icon: "clock", text: date.value }]);

// A message is markdown and may hold HTML; the menu's name needs its text only.
const plainMessage = computed(() => {
  const html = marked(props.pushMessage.shortMessage ?? "", { async: false });
  const { body } = new DOMParser().parseFromString(html, "text/html");
  // Line breaks and blocks leave no space in the text: the words around them would stick together.
  body.querySelectorAll(LINE_SELECTOR).forEach((element) => {
    element.before(" ");
    element.after(" ");
  });

  return body.textContent?.replace(/\s+/g, " ").trim();
});
</script>

<style lang="scss">
.push-message-card {
  $unread: "";

  @apply cursor-pointer;

  &--unread {
    $unread: &;
  }

  &__state {
    @apply sr-only;
  }

  &__message {
    --vc-markdown-render-font-size: theme("fontSize.sm");
    --vc-markdown-render-line-height: theme("fontSize.sm[1].lineHeight");

    #{$unread} & {
      @apply font-bold;
    }
  }
}
</style>
