<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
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
  ConfigProvider,
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from 'reka-ui'
import {
  getLocalTimeZone,
  parseDate,
  today,
  type CalendarDate,
  type DateValue,
} from '@internationalized/date'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { useControl, type Size } from '../control'
import { HkIconButton } from '../icon-button'
import { usePortalTheme } from '../portal'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  size?: Size
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  name?: string
  minDate?: string
  maxDate?: string
}>()

const model = defineModel<string>({ default: '' })
const open = ref(false)
let triggerElement: HTMLButtonElement | null = null
const control = useControl()
const { anchor, theme } = usePortalTheme()
const translations = {
  calendarLabel: 'Календарь',
  calendarPrev: 'Предыдущий месяц',
  calendarNext: 'Следующий месяц',
}
const monthFormatter = new Intl.DateTimeFormat('ru-RU', { month: 'long', timeZone: 'UTC' })

function parseIsoDate(value: string | undefined): CalendarDate | null {
  if (!value || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return null
  try {
    const parsed = parseDate(value)
    return parsed.toString() === value ? parsed : null
  } catch {
    return null
  }
}

const selectedDate = computed(() => parseIsoDate(model.value))
const minDateValue = computed(() => parseIsoDate(props.minDate))
const maxDateValue = computed(() => parseIsoDate(props.maxDate))
const placeholderText = computed(() => props.placeholder ?? 'дд.мм.гггг')

function formatDisplayDate(date: CalendarDate): string {
  return [
    String(date.day).padStart(2, '0'),
    String(date.month).padStart(2, '0'),
    String(date.year).padStart(4, '0'),
  ].join('.')
}

const displayValue = computed(() =>
  selectedDate.value ? formatDisplayDate(selectedDate.value) : (model.value ?? ''),
)
const hasValue = computed(() => displayValue.value.length > 0)

function clampToRange(date: CalendarDate): CalendarDate {
  if (minDateValue.value && date.compare(minDateValue.value) < 0) return minDateValue.value
  if (maxDateValue.value && date.compare(maxDateValue.value) > 0) return maxDateValue.value
  return date
}

const calendarPlaceholder = shallowRef<DateValue>(
  clampToRange(selectedDate.value ?? today(getLocalTimeZone())),
)

watch(open, (isOpen) => {
  if (isOpen)
    calendarPlaceholder.value = clampToRange(selectedDate.value ?? today(getLocalTimeZone()))
})

watch(selectedDate, (value) => {
  if (value) calendarPlaceholder.value = value
})

const triggerAttrs = computed(() => ({
  ...control(props.invalid),
  required: undefined,
  disabled: props.disabled,
}))

function onTriggerKeydown(event: KeyboardEvent) {
  if (props.disabled || !model.value) return
  if (event.key !== 'Backspace' && event.key !== 'Delete') return
  event.preventDefault()
  open.value = false
  model.value = ''
}

function rememberTrigger(event: MouseEvent) {
  triggerElement = event.currentTarget as HTMLButtonElement
}

function selectDate(date: DateValue | undefined) {
  if (!date) return
  model.value = date.toString()
  open.value = false
  void nextTick(() => triggerElement?.focus())
}

function updatePlaceholder(date: DateValue) {
  calendarPlaceholder.value = date
}

function toDateValue(value: unknown): DateValue {
  return value as DateValue
}

function monthTitle(date: DateValue): string {
  const month = monthFormatter.format(new Date(Date.UTC(date.year, date.month - 1, 15)))
  return month.charAt(0).toLocaleUpperCase('ru-RU') + month.slice(1) + ' ' + date.year
}
</script>

<template>
  <span ref="anchor" hidden></span>
  <ConfigProvider locale="ru-RU" :translations="translations">
    <PopoverRoot v-model:open="open" :modal="false">
      <PopoverTrigger as-child>
        <button
          v-bind="triggerAttrs"
          type="button"
          class="hk-control hk-entry hk-ui date-trigger"
          :class="{ 'is-empty': !hasValue }"
          :data-size="size ?? 'md'"
          @click="rememberTrigger"
          @keydown="onTriggerKeydown"
        >
          <span class="date-trigger-value">{{ hasValue ? displayValue : placeholderText }}</span>
          <CalendarDays aria-hidden="true" :size="18" class="date-trigger-icon" />
        </button>
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent
          align="start"
          :side-offset="6"
          :collision-padding="12"
          position-strategy="fixed"
          update-position-strategy="always"
          :data-theme="theme"
          class="hk-flyout hk-datepicker hk-ui"
        >
          <CalendarRoot
            :model-value="selectedDate"
            :placeholder="calendarPlaceholder"
            :min-value="minDateValue ?? undefined"
            :max-value="maxDateValue ?? undefined"
            :disabled="disabled"
            :prevent-deselect="true"
            :week-starts-on="1"
            weekday-format="short"
            :fixed-weeks="true"
            :initial-focus="true"
            locale="ru-RU"
            calendar-label="Календарь"
            class="date-calendar"
            @update:model-value="selectDate"
            @update:placeholder="updatePlaceholder"
          >
            <template #default="{ date, grid, weekDays }">
              <header class="date-header">
                <CalendarPrev v-slot="{ disabled: prevDisabled }" as-child>
                  <HkIconButton label="Предыдущий месяц" size="sm" :disabled="prevDisabled">
                    <ChevronLeft :size="18" />
                  </HkIconButton>
                </CalendarPrev>
                <CalendarHeading class="date-heading">
                  {{ monthTitle(toDateValue(date)) }}
                </CalendarHeading>
                <CalendarNext v-slot="{ disabled: nextDisabled }" as-child>
                  <HkIconButton label="Следующий месяц" size="sm" :disabled="nextDisabled">
                    <ChevronRight :size="18" />
                  </HkIconButton>
                </CalendarNext>
              </header>
              <CalendarGrid class="date-grid">
                <CalendarGridHead>
                  <CalendarGridRow>
                    <CalendarHeadCell
                      v-for="(weekDay, index) in weekDays"
                      :key="index"
                      class="date-weekday"
                    >
                      {{ weekDay }}
                    </CalendarHeadCell>
                  </CalendarGridRow>
                </CalendarGridHead>
                <CalendarGridBody>
                  <template v-for="month in grid" :key="toDateValue(month.value).toString()">
                    <CalendarGridRow v-for="(week, weekIndex) in month.rows" :key="weekIndex">
                      <CalendarCell
                        v-for="day in week"
                        :key="toDateValue(day).toString()"
                        :date="toDateValue(day)"
                        class="date-cell"
                      >
                        <CalendarCellTrigger
                          :day="toDateValue(day)"
                          :month="toDateValue(month.value)"
                          as="button"
                          type="button"
                          class="date-day"
                        >
                          {{ toDateValue(day).day }}
                        </CalendarCellTrigger>
                      </CalendarCell>
                    </CalendarGridRow>
                  </template>
                </CalendarGridBody>
              </CalendarGrid>
            </template>
          </CalendarRoot>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </ConfigProvider>
  <input v-if="name" type="hidden" :name="name" :value="model ?? ''" />
</template>

<style>
.hk-entry.date-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hk-space-2);
  width: 100%;
  padding-inline: var(--pad);
  text-align: left;
  cursor: pointer;
}
.hk-entry.date-trigger .date-trigger-value {
  min-width: 0;
  overflow-wrap: anywhere;
}
.hk-entry.date-trigger .date-trigger-icon {
  flex: none;
  color: var(--hk-text-secondary);
  transition: color var(--hk-time-fast) var(--hk-ease-out);
}
.hk-entry.date-trigger:enabled:hover .date-trigger-icon,
.hk-entry.date-trigger:focus-visible .date-trigger-icon,
.hk-entry.date-trigger[data-state='open'] .date-trigger-icon {
  color: var(--hk-brand-ink);
}
.hk-entry.date-trigger[data-state='open'] {
  border-color: var(--hk-action-primary);
}
.hk-entry.date-trigger.is-empty .date-trigger-value {
  color: var(--hk-text-secondary);
}

.hk-flyout.hk-datepicker {
  width: 21rem;
  max-width: calc(100vw - var(--hk-space-6));
  padding: var(--hk-space-4);
  border-radius: var(--hk-radius-panel);
}
.hk-datepicker .date-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hk-space-2);
  margin-bottom: var(--hk-space-3);
}
.hk-datepicker .date-heading {
  flex: 1;
  min-width: 0;
  margin: 0;
  text-align: center;
  font: var(--hk-type-label);
  color: var(--hk-text-heading);
  letter-spacing: normal;
  white-space: nowrap;
}
.hk-datepicker .date-grid {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 2px;
}
.hk-datepicker .date-weekday {
  padding: 0 0 var(--hk-space-1);
  text-align: center;
  font: var(--hk-type-caption);
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--hk-text-secondary);
}
.hk-datepicker .date-cell {
  padding: 0;
  text-align: center;
  vertical-align: middle;
}
.hk-datepicker .date-day {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  padding: 0;
  border: var(--hk-hairline) solid transparent;
  border-radius: var(--hk-radius-round);
  background: transparent;
  color: var(--hk-text-primary);
  font: var(--hk-type-table);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  outline: var(--hk-focus-width) solid transparent;
  outline-offset: 1px;
  transition:
    background-color var(--hk-time-fast) var(--hk-ease-out),
    color var(--hk-time-fast) var(--hk-ease-out),
    border-color var(--hk-time-fast) var(--hk-ease-out),
    outline-color var(--hk-time-base) var(--hk-ease-out);
}
.hk-datepicker .date-day:hover:not([data-selected], [data-disabled], [aria-disabled='true']) {
  background: var(--hk-bg-subtle);
  border-color: var(--hk-border-subtle);
}
.hk-datepicker .date-day[data-outside-view]:not([data-selected]) {
  color: var(--hk-text-secondary);
}
.hk-datepicker .date-day[data-today]:not([data-selected]) {
  border-color: var(--hk-brand-leaf);
  color: var(--hk-brand-ink);
  font-weight: 500;
}
.hk-datepicker .date-day[data-selected] {
  background: var(--hk-action-primary);
  border-color: var(--hk-action-primary);
  color: var(--hk-action-foreground);
  font-weight: 500;
}
.hk-datepicker .date-day[data-selected]:hover:not([data-disabled]) {
  background: var(--hk-action-hover);
  border-color: var(--hk-action-hover);
}
.hk-datepicker .date-day[data-disabled],
.hk-datepicker .date-day[aria-disabled='true'] {
  background: transparent;
  border-color: transparent;
  color: var(--hk-text-disabled);
  cursor: not-allowed;
}
.hk-datepicker .date-day[data-selected][data-disabled],
.hk-datepicker .date-day[data-selected][aria-disabled='true'] {
  background: var(--hk-bg-disabled);
  border-color: var(--hk-border-subtle);
  color: var(--hk-text-disabled);
}
.hk-datepicker .date-day:focus-visible {
  outline-color: var(--hk-focus-ring);
}
@media (any-pointer: coarse) {
  .hk-flyout.hk-datepicker {
    width: min(22rem, calc(100vw - var(--hk-space-4)));
    padding: var(--hk-space-2);
  }
  .hk-datepicker .date-grid {
    border-spacing: 0;
  }
  .hk-datepicker .date-day {
    width: var(--hk-hit-target);
    height: var(--hk-hit-target);
  }
}
@media (forced-colors: active) {
  .hk-datepicker .date-day {
    border-color: ButtonText;
  }
  .hk-datepicker .date-day[data-selected] {
    background: Highlight;
    color: HighlightText;
  }
  .hk-datepicker .date-day:focus-visible {
    outline-color: Highlight;
  }
}
</style>
