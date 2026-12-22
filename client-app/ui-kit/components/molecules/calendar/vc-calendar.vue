<template>
  <CalendarRoot
    ref="calendarRootRef"
    v-slot="{ weekDays, grid }"
    role="group"
    :calendar-label="t('ui_kit.calendar.aria_label')"
    :model-value="parsedModelValue"
    :placeholder="placeholderRef"
    :locale="resolvedLocale"
    :weekday-format="weekdayFormat"
    :week-starts-on="firstDayOfWeek"
    :min-value="minDateValue"
    :max-value="maxDateValue"
    :is-date-unavailable="isDateUnavailable"
    fixed-weeks
    :prevent-deselect="preventDeselect"
    :class="rootClasses"
    :data-test-id="dataTestId"
    @update:model-value="onUpdate"
    @update:placeholder="onPlaceholderUpdate"
    @keydown="onCalendarKeydown"
  >
    <div class="vc-calendar__header">
      <button
        type="button"
        class="vc-calendar__nav vc-calendar__nav--year-prev"
        :aria-label="t('ui_kit.calendar.previous_year')"
        :disabled="prevYearDisabled"
        :aria-disabled="prevYearDisabled || undefined"
        @click="goToPreviousYear"
      >
        <VcIcon name="chevron-double-left" />
      </button>

      <CalendarPrev
        class="vc-calendar__nav vc-calendar__nav--month-prev"
        :aria-label="t('ui_kit.calendar.previous_month')"
      >
        <VcIcon name="chevron-left" />
      </CalendarPrev>

      <CalendarHeading class="vc-calendar__heading" />

      <CalendarNext class="vc-calendar__nav vc-calendar__nav--month-next" :aria-label="t('ui_kit.calendar.next_month')">
        <VcIcon name="chevron-right" />
      </CalendarNext>

      <button
        type="button"
        class="vc-calendar__nav vc-calendar__nav--year-next"
        :aria-label="t('ui_kit.calendar.next_year')"
        :disabled="nextYearDisabled"
        :aria-disabled="nextYearDisabled || undefined"
        @click="goToNextYear"
      >
        <VcIcon name="chevron-double-right" />
      </button>
    </div>

    <CalendarGrid v-for="month in grid" :key="month.value.toString()" class="vc-calendar__grid-wrapper">
      <CalendarGridHead>
        <CalendarGridRow class="vc-calendar__weekrow">
          <CalendarHeadCell v-for="day in weekDays" :key="day" class="vc-calendar__weekday">
            {{ day }}
          </CalendarHeadCell>
        </CalendarGridRow>
      </CalendarGridHead>

      <CalendarGridBody class="vc-calendar__grid">
        <CalendarGridRow v-for="(weekDates, weekIndex) in month.rows" :key="weekIndex" class="vc-calendar__weekrow">
          <CalendarCell
            v-for="weekDate in weekDates"
            :key="weekDate.toString()"
            :date="weekDate"
            class="vc-calendar__cell"
          >
            <CalendarCellTrigger
              :day="weekDate"
              :month="month.value"
              class="vc-calendar__day"
              v-bind="dayAttrs(weekDate)"
            >
              <template v-if="hasDayContent" #default="dayProps">
                {{ dayProps.dayValue }}

                <slot name="day" v-bind="dayProps" :date="weekDate.toString()" />

                <span v-if="getDayDescriptionId(weekDate)" :id="getDayDescriptionId(weekDate)" class="sr-only">
                  {{ getDayDescription(weekDate) }}
                </span>
              </template>
            </CalendarCellTrigger>
          </CalendarCell>
        </CalendarGridRow>
      </CalendarGridBody>
    </CalendarGrid>

    <span v-if="softMin || softMax" :id="softBoundHintId" class="sr-only">
      {{ t("ui_kit.calendar.outside_suggested_range") }}
    </span>

    <div v-if="showFooter" class="vc-calendar__footer">
      <button
        type="button"
        class="vc-calendar__footer-btn"
        :disabled="todayDisabled"
        :aria-disabled="todayDisabled || undefined"
        @click="onTodayClick"
      >
        {{ t("ui_kit.calendar.today") }}
      </button>

      <button type="button" class="vc-calendar__footer-btn vc-calendar__footer-btn--ghost" @click="onClearClick">
        {{ t("ui_kit.calendar.clear") }}
      </button>
    </div>
  </CalendarRoot>
</template>

<script setup lang="ts">
import { uniqueId } from "lodash-es";
import {
  CalendarCell,
  CalendarCellTrigger,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHead,
  CalendarGridRow,
  CalendarHeadCell,
  CalendarHeading,
  CalendarNext,
  CalendarPrev,
  CalendarRoot,
} from "reka-ui";
import { computed, toRef, useSlots, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useComponentId } from "@/ui-kit/composables";
import { tryParseDate } from "@/ui-kit/utilities/date";
import { dateValueToIso, isToday, todayDate, useCalendarBase } from "./use-calendar-base";
import type { DateValue } from "@internationalized/date";
import type { ComponentPublicInstance } from "vue";

interface IProps {
  modelValue?: string;
  size?: VcCalendarSizeType;
  min?: string;
  max?: string;
  /**
   * Displayed month, as any ISO `YYYY-MM-DD` date inside it. Optional: left unset, the calendar
   * keeps owning the month and only reports it through `update:month`.
   */
  month?: string;
  /**
   * Advisory lower bound. Days before it are marked as out of the suggested range but stay
   * selectable, and month/year navigation is not gated. Use `min` for a boundary that must hold.
   */
  softMin?: string;
  /** Advisory upper bound. See `softMin`. */
  softMax?: string;
  /**
   * Predicate that returns true to mark a date unavailable (greyed out). Receives ISO YYYY-MM-DD.
   * The grid reads it once at mount: reka takes the predicate by value, so swapping it later does not re-filter the rendered days.
   */
  disabledDate?: VcCalendarDisabledDateType;
  /**
   * Keep a re-click on the selected day from clearing it. Default false: in a single-date FIELD
   * (VcDatePicker) with no `clearable` and no `showFooter` that click is the only pointer route back
   * to empty — and only while the selected day is selectable, since a disabled or unavailable one
   * ignores it. Set true where emptying would be data loss, such as a range endpoint.
   */
  preventDeselect?: boolean;
  showFooter?: boolean;
  locale?: string;
  firstDayOfWeek?: VcCalendarFirstDayOfWeekType;
  weekdayFormat?: VcCalendarWeekdayFormatType;
  /**
   * Screen-reader text per day, keyed by ISO `YYYY-MM-DD`. Rendered as a visually hidden span and
   * referenced with `aria-describedby` — a prop rather than markup because reka's own `aria-label`
   * on the cell keeps anything rendered inside it out of the accessible name.
   */
  dayDescriptions?: Record<string, string>;
  dataTestId?: string;
}

interface IEmits {
  (event: "update:modelValue", value: string | undefined): void;
  /**
   * First day of the displayed month, ISO `YYYY-MM-DD`. Fires once on mount with the starting
   * month, then on every month change: header arrows, year arrows, keyboard paging, or a
   * `modelValue` / `month` change that lands in another month. Day moves inside a month are silent.
   */
  (event: "update:month", value: string): void;
  /** The footer Clear button was pressed, even when the date was already empty. */
  (event: "clear"): void;
}

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  modelValue: undefined,
  size: "md",
  min: undefined,
  max: undefined,
  month: undefined,
  softMin: undefined,
  softMax: undefined,
  disabledDate: undefined,
  preventDeselect: false,
  showFooter: false,
  locale: undefined,
  firstDayOfWeek: undefined,
  weekdayFormat: "short",
  dayDescriptions: undefined,
  dataTestId: undefined,
});

function getInitialPlaceholder(): DateValue {
  return tryParseDate(props.month) ?? tryParseDate(props.modelValue) ?? todayDate();
}

const { t } = useI18n();

// reka's CalendarRoot forwards its root element via `$el`.
const calendarRootRef = useTemplateRef<ComponentPublicInstance | null>("calendarRootRef");

const parsedModelValue = computed<DateValue | undefined>(() => tryParseDate(props.modelValue));

const base = useCalendarBase({
  locale: toRef(props, "locale"),
  min: toRef(props, "min"),
  max: toRef(props, "max"),
  softMin: toRef(props, "softMin"),
  softMax: toRef(props, "softMax"),
  disabledDate: toRef(props, "disabledDate"),
  firstDayOfWeek: toRef(props, "firstDayOfWeek"),
  initialPlaceholder: getInitialPlaceholder,
  getRoot: () => calendarRootRef.value?.$el as Element | null | undefined,
  getSelectedIso: () => parsedModelValue.value?.toString(),
});

const {
  placeholderRef,
  resolvedLocale,
  minDateValue,
  maxDateValue,
  isDateUnavailable,
  isOutsideSoftBounds,
  prevYearDisabled,
  nextYearDisabled,
  onPlaceholderUpdate,
  goToPreviousYear,
  goToNextYear,
  clampToBounds,
  onCalendarKeydown,
  focusActiveCell,
} = base;

const slots = useSlots();

// --mode--single carries no rule in here any more, but it is a published class: a fork styling
// `.vc-calendar--mode--single …` would lose its rule silently if this stopped being emitted.
const rootClasses = computed(() => ["vc-calendar", `vc-calendar--size--${props.size}`, "vc-calendar--mode--single"]);

const softBoundHintId = useComponentId("vc-calendar-soft-hint");

// reka owns the cell's aria-label, so the reason goes into the description; `title` alone is hover-only.
// aria-current marks today, which reka only exposes as a data attribute.
function dayAttrs(date: DateValue): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (isToday(date)) {
    attrs["aria-current"] = "date";
  }
  // aria-describedby takes a LIST: a day can be both outside the suggested range (VCST-5097) and carry
  // a day description (VCST-5732), so the two ids compose instead of one overwriting the other.
  const describedBy: string[] = [];
  if (isOutsideSoftBounds(date)) {
    attrs["data-soft-out-of-bounds"] = "true";
    attrs.title = t("ui_kit.calendar.outside_suggested_range");
    describedBy.push(softBoundHintId);
  }
  const descriptionId = getDayDescriptionId(date);
  if (descriptionId) {
    describedBy.push(descriptionId);
  }
  if (describedBy.length > 0) {
    attrs["aria-describedby"] = describedBy.join(" ");
  }
  return attrs;
}

// Day cell composition. `day` renders after the day number, which the calendar keeps drawing itself
// so the size/selected/today typography stays owned here; `.vc-calendar__day` is positioned, so
// decorations can be placed absolutely. A description cannot be slot content: reka's explicit
// aria-label on the trigger excludes everything inside it from the accessible name, so the text is
// rendered visually hidden and referenced with aria-describedby instead. Reka's cell slot is handed
// over only when one of the two is in use, keeping an undecorated calendar's DOM byte-identical.
const hasDayContent = computed<boolean>(() => !!slots.day || Object.keys(props.dayDescriptions ?? {}).length > 0);

const dayDescriptionIdPrefix = uniqueId("vc-calendar-day-");

function getDayDescription(date: DateValue): string | undefined {
  return props.dayDescriptions?.[date.toString()] || undefined;
}

function getDayDescriptionId(date: DateValue): string | undefined {
  // The grid renders one month, so an ISO date appears at most once and is a safe id suffix.
  return getDayDescription(date) ? `${dayDescriptionIdPrefix}-${date.toString()}` : undefined;
}

function onUpdate(value: DateValue | DateValue[] | undefined): void {
  const single = Array.isArray(value) ? value[0] : value;
  const iso = dateValueToIso(single);
  emit("update:modelValue", iso);
}

const todayDisabled = computed<boolean>(() => {
  const now = todayDate();
  if (minDateValue.value && now.compare(minDateValue.value) < 0) {
    return true;
  }
  if (maxDateValue.value && now.compare(maxDateValue.value) > 0) {
    return true;
  }
  const predicate = isDateUnavailable.value;
  if (predicate && predicate(now)) {
    return true;
  }
  return false;
});

function onTodayClick(): void {
  if (todayDisabled.value) {
    return;
  }
  const now = todayDate();
  placeholderRef.value = now;
  onUpdate(now);
}

function onClearClick(): void {
  emit("update:modelValue", undefined);
  // An already-empty field emits no model change, but the shell still has to see the action.
  emit("clear");
}

// Sync placeholder to incoming model value so external state changes scroll the view. Clamped so an
// out-of-bounds seed (e.g. today after a past max) cannot open a fully-disabled month. A cleared selection
// falls back to today only while the calendar owns its month; a consumer driving `month` keeps the view (and
// the focusable cell) where it is.
watch(
  () => props.modelValue,
  (next) => {
    const parsed = tryParseDate(next);
    if (parsed) {
      placeholderRef.value = clampToBounds(parsed);
    } else if (!tryParseDate(props.month)) {
      placeholderRef.value = clampToBounds(getInitialPlaceholder());
    }
  },
);

// Same for a consumer-driven month.
watch(
  () => props.month,
  (next) => {
    const parsed = tryParseDate(next);
    if (parsed) {
      placeholderRef.value = parsed;
    }
  },
);

// Every way of changing the view — header arrows, year arrows, keyboard paging, a modelValue or
// month jump — lands on the placeholder, so one watcher reports them all. Keyed on the month start
// so day-level moves within a month stay silent.
watch(
  () => placeholderRef.value.set({ day: 1 }).toString(),
  (monthStart) => {
    emit("update:month", monthStart);
  },
  { immediate: true },
);

defineExpose({
  focusActiveCell,
});
</script>

<style lang="scss" src="./vc-calendar.scss"></style>
