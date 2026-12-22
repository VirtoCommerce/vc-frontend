<template>
  <RangeCalendarRoot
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
    :disabled="disabled"
    :readonly="readonly"
    allow-non-contiguous-ranges
    fixed-weeks
    prevent-deselect
    :class="rootClasses"
    :data-test-id="dataTestId"
    @update:model-value="onUpdate"
    @update:start-value="onStartValueUpdate"
    @update:valid-model-value="onValidModelValueUpdate"
    @update:placeholder="onPlaceholderUpdate"
    @keydown.capture="onCalendarKeydownCapture"
    @keydown="onCalendarKeydown"
    @pointerdown="endEscapeRevert"
  >
    <div class="vc-range-calendar__header">
      <button
        type="button"
        class="vc-range-calendar__nav vc-range-calendar__nav--year-prev"
        :aria-label="t('ui_kit.calendar.previous_year')"
        :disabled="prevYearDisabled"
        :aria-disabled="prevYearDisabled || undefined"
        @click="goToPreviousYear"
      >
        <VcIcon name="chevron-double-left" />
      </button>

      <RangeCalendarPrev
        class="vc-range-calendar__nav vc-range-calendar__nav--month-prev"
        :aria-label="t('ui_kit.calendar.previous_month')"
      >
        <VcIcon name="chevron-left" />
      </RangeCalendarPrev>

      <RangeCalendarHeading class="vc-range-calendar__heading" />

      <RangeCalendarNext
        class="vc-range-calendar__nav vc-range-calendar__nav--month-next"
        :aria-label="t('ui_kit.calendar.next_month')"
      >
        <VcIcon name="chevron-right" />
      </RangeCalendarNext>

      <button
        type="button"
        class="vc-range-calendar__nav vc-range-calendar__nav--year-next"
        :aria-label="t('ui_kit.calendar.next_year')"
        :disabled="nextYearDisabled"
        :aria-disabled="nextYearDisabled || undefined"
        @click="goToNextYear"
      >
        <VcIcon name="chevron-double-right" />
      </button>
    </div>

    <RangeCalendarGrid v-for="month in grid" :key="month.value.toString()" class="vc-range-calendar__grid-wrapper">
      <RangeCalendarGridHead>
        <RangeCalendarGridRow class="vc-range-calendar__weekrow">
          <RangeCalendarHeadCell v-for="day in weekDays" :key="day" class="vc-range-calendar__weekday">
            {{ day }}
          </RangeCalendarHeadCell>
        </RangeCalendarGridRow>
      </RangeCalendarGridHead>

      <RangeCalendarGridBody class="vc-range-calendar__grid">
        <RangeCalendarGridRow
          v-for="(weekDates, weekIndex) in month.rows"
          :key="weekIndex"
          class="vc-range-calendar__weekrow"
        >
          <RangeCalendarCell
            v-for="weekDate in weekDates"
            :key="weekDate.toString()"
            :date="weekDate"
            class="vc-range-calendar__cell"
          >
            <RangeCalendarCellTrigger
              :day="weekDate"
              :month="month.value"
              class="vc-range-calendar__day"
              v-bind="dayAttrs(weekDate)"
            />
          </RangeCalendarCell>
        </RangeCalendarGridRow>
      </RangeCalendarGridBody>
    </RangeCalendarGrid>

    <div v-if="showFooter" class="vc-range-calendar__footer">
      <button
        type="button"
        class="vc-range-calendar__footer-btn"
        :disabled="disabled || readonly"
        :aria-disabled="disabled || readonly || undefined"
        @click="onClearClick"
      >
        {{ t("ui_kit.calendar.clear") }}
      </button>
    </div>
  </RangeCalendarRoot>
</template>

<script setup lang="ts">
import {
  RangeCalendarCell,
  RangeCalendarCellTrigger,
  RangeCalendarGrid,
  RangeCalendarGridBody,
  RangeCalendarGridHead,
  RangeCalendarGridRow,
  RangeCalendarHeadCell,
  RangeCalendarHeading,
  RangeCalendarNext,
  RangeCalendarPrev,
  RangeCalendarRoot,
} from "reka-ui";
import { computed, nextTick, shallowRef, toRef, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { tryParseDate } from "@/ui-kit/utilities/date";
import { dateValueToIso, isToday, todayDate, useCalendarBase } from "./use-calendar-base";
import type { DateValue } from "@internationalized/date";
import type { DateRange } from "reka-ui";
import type { ComponentPublicInstance } from "vue";

interface IProps {
  /** Both endpoints as ISO YYYY-MM-DD. A start-only value renders as an in-progress pick. */
  modelValue?: VcDateRangeType;
  size?: VcCalendarSizeType;
  /** ISO YYYY-MM-DD min boundary; earlier days render disabled. */
  min?: string;
  /** ISO YYYY-MM-DD max boundary; later days render disabled. */
  max?: string;
  /**
   * Predicate that returns true to mark a date unavailable (hatched, distinct from min/max). Receives ISO YYYY-MM-DD.
   * The grid reads it once at mount: reka takes the predicate by value, so swapping it later does not re-filter the rendered days.
   *
   * An unavailable day cannot BE an endpoint, but a range may span one: the grid runs with reka's
   * `allowNonContiguousRanges`, so such a day renders inside the band and keeps its own strike-through.
   * Without it reka refuses the completing pick outright and the repeat press destroys the anchor.
   */
  disabledDate?: VcCalendarDisabledDateType;
  /**
   * Freeze the grid. The shell also gates its own update handler, but without this reka still mutates
   * its internal start/end on a click and paints a range the model does not hold.
   */
  disabled?: boolean;
  /** As `disabled`, but the days stay focusable for reading. */
  readonly?: boolean;
  /** Show the footer (Clear button). */
  showFooter?: boolean;
  /** Override locale; defaults to active i18n locale. */
  locale?: string;
  firstDayOfWeek?: VcCalendarFirstDayOfWeekType;
  weekdayFormat?: VcCalendarWeekdayFormatType;
  dataTestId?: string;
}

interface IEmits {
  /** Fires for the anchor pick (start only) as well as the completed range. */
  (event: "update:modelValue", value: VcDateRangeType | undefined): void;
  /** The footer Clear button was pressed, even when the range was already empty. */
  (event: "clear"): void;
}

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  size: "md",
  disabled: false,
  readonly: false,
  showFooter: false,
  weekdayFormat: "short",
});

// First candidate that parses wins; today is the floor.
function preferredPlaceholder(...isoCandidates: (string | undefined)[]): DateValue {
  return isoCandidates.map((iso) => tryParseDate(iso)).find((parsed) => !!parsed) ?? todayDate();
}

function getInitialPlaceholder(): DateValue {
  return preferredPlaceholder(props.modelValue?.start, props.modelValue?.end);
}

const { t } = useI18n();

const calendarRootRef = useTemplateRef<ComponentPublicInstance | null>("calendarRootRef");

function parseRange(value: VcDateRangeType | undefined): DateRange {
  return { start: tryParseDate(value?.start), end: tryParseDate(value?.end) };
}

// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const initialRange = props.modelValue;

// Pushed, not computed: a swallowed Escape revert has to re-read a model that did not change.
const parsedModelValue = shallowRef<DateRange>(parseRange(initialRange));

const {
  placeholderRef,
  resolvedLocale,
  minDateValue,
  maxDateValue,
  isDateUnavailable,
  prevYearDisabled,
  nextYearDisabled,
  onPlaceholderUpdate,
  goToPreviousYear,
  goToNextYear,
  clampToBounds,
  onCalendarKeydown: baseOnCalendarKeydown,
  focusActiveCell,
} = useCalendarBase({
  locale: toRef(props, "locale"),
  min: toRef(props, "min"),
  max: toRef(props, "max"),
  disabledDate: toRef(props, "disabledDate"),
  firstDayOfWeek: toRef(props, "firstDayOfWeek"),
  initialPlaceholder: getInitialPlaceholder,
  getRoot: () => calendarRootRef.value?.$el as Element | null | undefined,
  getSelectedIso: () => parsedModelValue.value.start?.toString() ?? parsedModelValue.value.end?.toString(),
});

const rootClasses = computed(() => ["vc-range-calendar", `vc-range-calendar--size--${props.size}`]);

// reka marks today with a data attribute only; aria-current is what a reader announces.
function dayAttrs(date: DateValue): Record<string, string> {
  return isToday(date) ? { "aria-current": "date" } : {};
}

// Dedup snapshot: props.modelValue is still stale during reka's same-tick round trip.
let lastKnown: VcDateRangeType | undefined = initialRange;

// What reka would restore on Escape. It refreshes only on in-grid completions, so an outside commit stales it.
let rekaRevertTarget: VcDateRangeType | undefined = initialRange;

// Outside commits plus complete in-grid picks — not the anchor we emit ourselves; Escape cancels that.
let committedRange: VcDateRangeType | undefined = initialRange;

// Swallows reka's duplicate update:startValue echo after it swaps and commits a completed range.
let pendingCompleteRangeStart: string | undefined;

// reka cannot represent an end-only range and re-anchors it as start; that echo must not be forwarded.
let suppressExternalSyncEcho = false;

// Every push INTO reka draws a same-tick echo, so the guard is armed for exactly one tick.
function suppressEchoForOneTick(): void {
  suppressExternalSyncEcho = true;
  void nextTick(() => {
    suppressExternalSyncEcho = false;
  });
}

// reka restores startValue and endValue separately; only the whole range it settles on may leave.
// "stale" aims at a target that would destroy or resurrect a range.
let pendingRevert: "fresh" | "stale" | undefined;

// reka's own startValue, mirrored. Its internals run backward exactly when this is the emitted END,
// which is the only tell it leaves; the model cannot stand in for it — an end-only model has no start
// at all, and an uncontrolled host never advances one.
let rekaStartIso: string | undefined = initialRange?.start;

// reka drags the view to its revert target, so the month the user was reading has to be kept here.
let revertViewSnapshot: DateValue | undefined;

function isSameRange(a: VcDateRangeType | undefined, b: VcDateRangeType | undefined): boolean {
  return a?.start === b?.start && a?.end === b?.end;
}

function emitRange(value: VcDateRangeType | undefined): void {
  if (suppressExternalSyncEcho) {
    return;
  }
  if (isSameRange(value, lastKnown)) {
    return;
  }
  lastKnown = value;
  emit("update:modelValue", value);
}

function toRange(value: DateRange | undefined): VcDateRangeType | undefined {
  const start = dateValueToIso(value?.start);
  const end = dateValueToIso(value?.end);
  return start || end ? { start, end } : undefined;
}

// reka refreshes its Escape target on an in-grid completion but ALSO on a revert we refused. Only the
// first is a commit, and what we last emitted is the test: a refused revert never reaches the model.
function onValidModelValueUpdate(value: DateRange | undefined): void {
  rekaRevertTarget = toRange(value);
  if (isSameRange(rekaRevertTarget, lastKnown)) {
    committedRange = rekaRevertTarget;
  }
}

// reka re-reads the model only on a prop change, so after a swallowed revert the grid needs this.
// From committedRange, not the prop: an uncontrolled host never writes the emit back, so after a Clear
// the prop still holds the range we just deleted and the grid would repaint it with nothing emitted.
function resyncRekaWithCommitted(): void {
  // reka answers with echoes of our own value, exactly like an external sync.
  suppressEchoForOneTick();
  parsedModelValue.value = parseRange(committedRange);
  // reka moved its placeholder to the revert target; nothing else would bring the view back — and it
  // belongs on the range we hold, not on the prop. With nothing to restore, a Clear leaves it alone:
  // moving it would drag the user off the month they were reading.
  const target = committedRange ? preferredPlaceholder(committedRange.start, committedRange.end) : revertViewSnapshot;
  if (target) {
    placeholderRef.value = clampToBounds(target);
  }
}

function onUpdate(value: DateRange | undefined): void {
  // The authoritative end of a revert: reka writes both values in one handler, so the whole value lands
  // here. Clearing the guard on the conclusion keeps it independent of the flush shape.
  const isStaleRevert = pendingRevert === "stale";
  endEscapeRevert();

  if (isStaleRevert) {
    // Against the range we hold: forwarding reka's would drop a typed value or resurrect a deleted one.
    emitRange(committedRange);
    resyncRekaWithCommitted();
    return;
  }

  const range = toRange(value);
  if (!range) {
    pendingCompleteRangeStart = undefined;
    emitRange(undefined);
    return;
  }
  const { start, end } = range;
  // reka rewrites an end-only range as a start anchor; on an Escape revert that echo arrives here.
  if (start && !end && lastKnown?.end && !lastKnown.start && start === lastKnown.end) {
    return;
  }
  if (start && end) {
    pendingCompleteRangeStart = start;
    void nextTick(() => {
      pendingCompleteRangeStart = undefined;
    });
  }
  const anchorIso = rekaStartIso;
  emitRange(range);
  // reka orders only the range it emits; its own start/end keep the backward order and the grid paints
  // from those — caps facing outward, no band. A controlled host is rescued by the prop echo, an
  // uncontrolled one by nothing. The anchor having become the end is the only tell reka leaves.
  if (start && end && anchorIso === end && anchorIso !== start) {
    suppressEchoForOneTick();
    parsedModelValue.value = parseRange(range);
  }
}

function onClearClick(): void {
  // The button is disabled too, but a programmatic click would still reach this.
  if (props.disabled || props.readonly) {
    return;
  }
  // The props watch skips our own echo, so this is the only place that can tell Escape the range is gone.
  committedRange = undefined;
  // reka paints from this ref, and the props watch only refreshes it when a parent writes the emit
  // back — an uncontrolled host would keep the old range on screen.
  parsedModelValue.value = parseRange(undefined);
  emitRange(undefined);
  // emitRange dedups an already-empty model, but shells still need to react to the explicit action.
  emit("clear");
}

// Capture phase: reka's cell trigger stops arrows/Enter/Space from bubbling
// (RangeCalendarCellTrigger.js: handleArrowKey calls stopPropagation), so a keyboard pick after an
// unanswered Escape would meet a guard still armed. reka's revert lands within the same task — its
// Escape handler writes startValue/endValue and the pre-flush pair watcher writes modelValue
// (RangeCalendarRoot.js:290, :260) — so only a synthetic same-task key sequence disarms it early.
function onCalendarKeydownCapture(event: KeyboardEvent): void {
  if (event.key !== "Escape") {
    endEscapeRevert();
  }
}

function onCalendarKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    pendingRevert = isSameRange(rekaRevertTarget, committedRange) ? "fresh" : "stale";
    revertViewSnapshot = placeholderRef.value;
    return;
  }
  endEscapeRevert();
  baseOnCalendarKeydown(event);
}

// A fresh gesture means the revert landed or never will; a guard left armed swallows the next pick.
function endEscapeRevert(): void {
  pendingRevert = undefined;
}

function onStartValueUpdate(value: DateValue | undefined): void {
  // Mirrors every startValue reka reports, including the echoes the guards below drop.
  rekaStartIso = dateValueToIso(value);
  if (pendingRevert) {
    return;
  }
  const iso = dateValueToIso(value);
  if (!iso) {
    return;
  }
  if (pendingCompleteRangeStart === iso) {
    pendingCompleteRangeStart = undefined;
    return;
  }
  if (lastKnown?.end && !lastKnown.start) {
    return;
  }
  emitRange({ start: iso, end: undefined });
}

// use-calendar-base does not sync the placeholder on model changes — this watch does.
// Two sources rather than one array getter: a fresh array never compares equal, so a prop object that
// carries the same two dates would re-run all of this — moving the view and arming the echo guard.
watch([() => props.modelValue?.start, () => props.modelValue?.end], ([newStart, newEnd], [oldStart]) => {
  parsedModelValue.value = parseRange(props.modelValue);
  // Our own anchor returns as a prop change too; only a value we did not emit is a commit.
  if (!isSameRange(props.modelValue, lastKnown)) {
    committedRange = props.modelValue;
  }
  // Resync so a later user pick isn't deduped against a stale snapshot.
  lastKnown = props.modelValue;
  // Swallow reka's same-tick echo from being fed this external value.
  suppressEchoForOneTick();
  // A changed start must win: reka's placeholder-follows-startValue overrides any end preference later.
  const startChanged = newStart !== oldStart;
  placeholderRef.value = clampToBounds(preferredPlaceholder(startChanged ? newStart : newEnd, newEnd, newStart));
});

defineExpose({ focusActiveCell });
</script>

<style lang="scss" src="./vc-range-calendar.scss"></style>
