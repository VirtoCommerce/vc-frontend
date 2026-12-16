<template>
  <div
    class="account-menu-panel"
    :class="{ 'account-menu-panel--single': columns.length < 2 }"
    data-test-id="account-menu"
  >
    <!-- The head and the footer are tab stops inside the region, so VcScrollbar adds none of its own. -->
    <VcScrollbar vertical stable-gutter class="account-menu-panel__scroll">
      <router-link
        to="/account/dashboard"
        class="account-menu-panel__head"
        data-test-id="dashboard-link"
        @click="onLinkClick"
      >
        <span class="account-menu-panel__avatar" aria-hidden="true">
          <template v-if="initials">{{ initials }}</template>

          <VcIcon v-else name="user" size="sm" />
        </span>

        <span class="account-menu-panel__identity">
          <span class="account-menu-panel__name" data-test-id="customer-name-label" :title="name">{{ name }}</span>

          <span
            v-if="organizationName"
            class="account-menu-panel__subtitle"
            data-test-id="organization-name-label"
            :title="organizationName"
          >
            {{ organizationName }}
          </span>

          <span
            v-else-if="email"
            class="account-menu-panel__subtitle"
            data-test-id="customer-email-label"
            :title="email"
          >
            {{ email }}
          </span>
        </span>
      </router-link>

      <VcMenuList
        v-if="columns.length"
        role="menu"
        :aria-label="$t('shared.layout.header.account_menu.sections')"
        class="account-menu-panel__sections"
        @click="onLinkClick"
      >
        <div v-for="(column, index) in columns" :key="index" class="account-menu-panel__column">
          <fieldset
            v-for="section in column"
            :key="section.id"
            :aria-labelledby="getHeadingId(section)"
            class="account-menu-panel__section"
          >
            <div :id="getHeadingId(section)" class="account-menu-panel__heading">{{ section.title }}</div>

            <template v-for="link in section.children" :key="getLinkKey(link)">
              <LinkDefault v-if="isSidebarOnly(link)" :item="link" />

              <ExtensionPoint v-else category="accountMenu" :name="link.id" :item="link">
                <LinkDefault :item="link" />
              </ExtensionPoint>
            </template>
          </fieldset>
        </div>
      </VcMenuList>

      <AccountMenuFooter
        class="account-menu-panel__footer"
        :operator-label="operatorLabel"
        @sign-out="emit('signOut')"
        @back-to-operator="emit('backToOperator')"
      />
    </VcScrollbar>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useAccountMenuSections } from "@/shared/account/composables/useAccountMenuSections";
import { useComponentId } from "@/ui-kit/composables";
import AccountMenuFooter from "./account-menu-footer.vue";
import type { ExtendedMenuLinkType } from "@/core/types";
import type { AccountMenuSectionType } from "@/shared/account/composables/useAccountMenuSections";
import LinkDefault from "@/shared/account/components/account-navigation-link-components/link-default.vue";

interface IEmits {
  (event: "navigate"): void;
  (event: "signOut"): void;
  (event: "backToOperator"): void;
}

interface IProps {
  initials: string;
  name: string;
  organizationName?: string;
  email?: string;
  operatorLabel?: string;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();

const { sections } = useAccountMenuSections();

const headingIdPrefix = useComponentId("account-menu-panel-heading");

// Plain, past the extension point: the host's Orders and Lists rows add the page's filters or lists under them.
const SIDEBAR_ONLY_ROW_IDS: ReadonlySet<string> = new Set(["orders", "lists"]);

// A section weighs its rows plus one for its heading. The priority order stays; the split leaves the two columns
// closest in weight, on a tie the left one taller, as the reading starts there.
function splitIntoColumns(shown: AccountMenuSectionType[]): AccountMenuSectionType[][] {
  const weights = shown.map((section) => section.children.length + 1);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let split = shown.length;
  let smallestGap = Infinity;
  let left = 0;

  for (let index = 1; index < shown.length; index++) {
    left += weights[index - 1];
    const gap = Math.abs(total - 2 * left);

    // The later of two splits with the same gap is the one with the taller left column.
    if (gap <= smallestGap) {
      smallestGap = gap;
      split = index;
    }
  }

  return [shown.slice(0, split), shown.slice(split)];
}

// Only the columns with sections: one section renders one column.
const columns = computed<AccountMenuSectionType[][]>(() =>
  splitIntoColumns(sections.value.filter((section) => section.children.length > 0)).filter(
    (column) => column.length > 0,
  ),
);

function getHeadingId(section: AccountMenuSectionType): string {
  return `${headingIdPrefix}-${section.id}`;
}

// The corporate rows come without an id; their routes tell them apart.
function getLinkKey(link: ExtendedMenuLinkType): string {
  return link.id ?? JSON.stringify(link.route);
}

function isSidebarOnly(link: ExtendedMenuLinkType): boolean {
  return !!link.id && SIDEBAR_ONLY_ROW_IDS.has(link.id);
}

// Navigation alone would not close the menu: the router ignores a click on the link of the current page.
// A modified click is left to the browser and keeps this page, and the menu, as they were.
function onLinkClick(event: MouseEvent): void {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }

  if (event.target instanceof Element && event.target.closest("a")) {
    emit("navigate");
  }
}
</script>

<style lang="scss">
@use "@/ui-kit/styles/focus-ring" as *;

.account-menu-panel {
  $single: "";

  // min-w-60, one column's width: with no sections shown, the head and the footer give the panel no width.
  @apply min-w-60 text-sm text-additional-950;

  &--single {
    $single: &;
  }

  &__scroll {
    $inset: calc(var(--vc-popover-padding, 0px) + var(--vc-popover-border-width, 0px));
    $bar-width: var(--vc-scrollbar-size);

    @apply flex flex-col;

    // The notifications dropdown's reserve in the same header row; the card's padding and border sit outside the panel.
    max-height: calc(100vh - 10rem - 2 * #{$inset});

    // The region reaches into the card's end inset, so the bar sits in its middle (at the card's edge when the inset is
    // narrower than the bar) and the content keeps equal insets while the bar is no wider than the inset. Only where
    // the kit draws its own bar (`@supports selector(::-webkit-scrollbar)`); iOS/iPadOS Safari passes that test but
    // draws overlay bars, so there the end inset is the bar's width smaller (a known gap).
    @supports selector(::-webkit-scrollbar) {
      margin-inline-end: calc(-1 * min(#{$inset}, (#{$inset} + #{$bar-width}) / 2));
      padding-inline-end: max(0px, (#{$inset} - #{$bar-width}) / 2);
    }
  }

  &__head {
    // Takes the panel's width and adds none, so a long name or subtitle truncates instead of widening the panel.
    @apply mb-3 flex w-0 min-w-full items-center gap-3 rounded-[--vc-radius] px-3 py-2;

    // The ink stays: primary on this surface falls under 4.5:1 in most light presets and some dark ones.
    &:hover {
      @apply bg-neutral-50;
    }

    // The panel scrolls, so an outset ring would be clipped at its edges.
    &:focus-visible {
      @include focus-ring($inset: true);
    }
  }

  &__avatar {
    --vc-icon-color: currentColor;

    @apply grid size-10 flex-none place-items-center rounded-full bg-neutral-200 text-sm font-bold text-neutral-800;
  }

  &__identity {
    @apply min-w-0;
  }

  &__name {
    @apply block truncate font-bold;
  }

  &__subtitle {
    @apply block truncate text-xs text-neutral-600;
  }

  &__sections {
    // The account sidebar's row radius in classic.
    --vc-menu-item-radius: theme("borderRadius.md");

    @apply grid grid-cols-2 items-start gap-4;

    #{$single} & {
      @apply grid-cols-1;
    }
  }

  &__column {
    @apply flex w-60 min-w-0 flex-col gap-4;
  }

  &__section {
    // neutral-200: the colour VcPopover gives its own card outline. min-w-0: preflight misses the fieldset's
    // min-inline-size: min-content.
    @apply flex min-w-0 flex-col rounded-[--vc-radius] border border-neutral-200 p-2;
  }

  &__heading {
    // px-3: the rows' own inline padding, so the caption lines up with their text.
    @apply mb-1 px-3 text-xs text-neutral-600;
  }

  &__footer {
    // As __head: a long operator name truncates instead of widening the panel.
    @apply mt-3 w-0 min-w-full;
  }
}
</style>
