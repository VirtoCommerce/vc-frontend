<template>
  <router-link to="/contacts" class="contact-administrator-link">
    {{ $t("common.links.contact_administrator") }}
  </router-link>
</template>

<style lang="scss">
.contact-administrator-link {
  @apply text-[--link-color];

  &:hover {
    @apply text-[--link-hover-color];
  }
}
</style>
