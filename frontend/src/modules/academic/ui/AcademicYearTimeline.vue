<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue'
import type { YearView, TermView } from '../api/academicApi'
import { days, timeline } from '../model/timeline'
import { formatDate } from '../model/dates'

const props = defineProps<{ year: YearView; terms: readonly TermView[] }>()
const segments = computed(() => timeline(props.year, props.terms))
const length = computed(() => days(props.year.startDate, props.year.endDate) + 1)
const month = new Intl.DateTimeFormat('ru-RU', { month: 'short', timeZone: 'UTC' })
const months = computed(() => {
  const { startDate, endDate } = props.year
  const ticks = []
  const date = new Date(startDate)
  date.setUTCDate(1)
  while (date.getTime() <= Date.parse(endDate) && ticks.length <= 12) {
    const start = Math.max(date.getTime(), Date.parse(startDate))
    const label = month.format(date).slice(0, 3)
    date.setUTCMonth(date.getUTCMonth() + 1)
    const end = Math.min(date.getTime(), Date.parse(endDate) + 86400000)
    ticks.push({ label, width: end - start })
  }
  return ticks.length > 12 ? [] : ticks
})
const moscow = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' })
const today = ref(moscow.format(new Date()))
const timer = setInterval(() => (today.value = moscow.format(new Date())), 60000)
onUnmounted(() => clearInterval(timer))
const marker = computed(() => {
  const { startDate, endDate, status } = props.year
  if (status !== 'ACTIVE' || today.value < startDate || today.value > endDate) return null
  return ((days(startDate, today.value) + 0.5) / length.value) * 100 + '%'
})
</script>
<template>
  <div role="group" aria-label="Распределение семестров" class="timeline hk-caption">
    <div v-if="months.length" aria-hidden="true" class="text-muted-ink mb-2 flex text-center">
      <span v-for="(tick, index) in months" :key="index" class="tick" :style="{ flex: tick.width }"
        ><span>{{ tick.label }}</span></span
      >
    </div>
    <div class="rounded-control relative flex overflow-hidden">
      <div
        v-for="(part, index) in segments"
        :key="index"
        :style="{ flex: part.length }"
        :title="part.description"
        :class="
          part.gap
            ? 'bg-subtle text-muted-ink'
            : part.alternate
              ? 'bg-note text-heading'
              : 'bg-selected text-heading'
        "
        class="period"
      >
        <span class="sr-only">{{ part.description }}</span>
        <span class="caption" aria-hidden="true">{{ part.label }}</span>
      </div>
      <span
        v-if="marker"
        :style="{ left: marker }"
        class="today absolute inset-y-0 w-0.5"
        :title="'Сегодня · ' + formatDate(today)"
        ><span class="sr-only">Сегодня {{ formatDate(today) }}</span></span
      >
    </div>
    <div v-if="segments.some((part) => part.gap)" class="text-muted-ink mt-2">
      <p v-for="gap in segments.filter((part) => part.gap)" :key="gap.description">
        {{ gap.description }}
      </p>
    </div>
  </div>
</template>
<style scoped>
.timeline {
  container-type: inline-size;
}
.today {
  background: linear-gradient(
    to bottom,
    var(--hk-brand-leaf) 24%,
    transparent 24% 76%,
    var(--hk-brand-leaf) 76%
  );
}
.tick,
.period {
  container-type: inline-size;
  min-width: 0;
  overflow: hidden;
  text-align: center;
  white-space: nowrap;
}
.period {
  padding-block: var(--hk-space-2);
  box-shadow: inset -1px 0 var(--hk-bg-surface);
}
@container (width < 7.5rem) {
  .caption {
    visibility: hidden;
  }
}
@container (width < 28rem) {
  .tick:nth-child(even) {
    visibility: hidden;
  }
  .tick:nth-child(odd) {
    overflow: visible;
  }
}
@container (width < 1rem) {
  .tick span {
    visibility: hidden;
  }
}
</style>
