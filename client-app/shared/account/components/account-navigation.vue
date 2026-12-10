<template>
  <div class="account-navigation">
    <VcWidget v-for="section in sections" :key="section.id" :title="section.title" size="sm">
      <template #default-container>
        <div class="account-navigation__container">
          <ExtensionPoint
            v-for="link in section.children"
            :key="link.id"
            :item="link"
            category="accountMenu"
            :name="link.id"
          >
            <LinkDefault :item="link" />
          </ExtensionPoint>
        </div>
      </template>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import { useAccountMenuSections } from "@/shared/account/composables/useAccountMenuSections";
import LinkDefault from "./account-navigation-link-components/link-default.vue";

const { sections } = useAccountMenuSections();
</script>

<style lang="scss">
.account-navigation {
  @apply space-y-4;

  &__container {
    @apply pt-3 px-4 pb-4;
  }
}
</style>
