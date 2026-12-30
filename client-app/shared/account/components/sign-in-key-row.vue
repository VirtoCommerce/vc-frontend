<template>
  <li class="sign-in-key-row">
    <VcIcon class="sign-in-key-row__icon" :name="icon" color="--color-neutral-500" />

    <div class="sign-in-key-row__info">
      <div class="sign-in-key-row__name">
        {{ name }}
      </div>

      <div class="sign-in-key-row__details">
        {{ details }}
      </div>
    </div>

    <VcButton
      v-if="renamable"
      icon="edit"
      variant="ghost"
      color="neutral"
      size="sm"
      :aria-label="$t('pages.account.security.rename_key_label', { name })"
      @click="emit('rename')"
    />

    <VcButton
      v-if="deletable"
      icon="trash"
      variant="ghost"
      color="neutral"
      size="sm"
      :aria-label="$t('pages.account.security.delete_key_label', { name })"
      @click="emit('delete')"
    />
  </li>
</template>

<script setup lang="ts">
interface IEmits {
  (event: "rename"): void;
  (event: "delete"): void;
}

interface IProps {
  name: string;
  details: string;
  icon?: string;
  renamable?: boolean;
  deletable?: boolean;
}

const emit = defineEmits<IEmits>();

withDefaults(defineProps<IProps>(), {
  icon: "key",
});
</script>

<style lang="scss">
.sign-in-key-row {
  @apply flex items-center gap-3 px-4 py-3;

  &__icon {
    @apply shrink-0;
  }

  &__info {
    @apply min-w-0 grow;
  }

  &__name {
    @apply truncate font-bold;
  }

  &__details {
    @apply text-sm text-neutral-600;
  }
}
</style>
