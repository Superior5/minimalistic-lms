<script setup lang="ts">
import { HkAccordion } from '@/shared/ui/accordion'
import {
  Ellipsis,
  Play,
  SlidersHorizontal,
  CalendarDays,
  Clock,
  GraduationCap,
} from 'lucide-vue-next'
import { computed } from 'vue'
import type { CourseView, OfferingView } from '../api/coursesApi'
import { formatCredits, formatDate, formatDateTime } from '../model/format'
import { offeringActions } from '../model/offeringActions'
import { assessmentTypeLabels, offeringStatusLabels, offeringStatusTones } from '../model/status'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  course: CourseView
  offering: OfferingView
  periodOpen: boolean
}>()

const emit = defineEmits<{
  edit: [offering: OfferingView]
  activate: [offering: OfferingView]
  complete: [offering: OfferingView]
  archive: [offering: OfferingView]
  reopen: [offering: OfferingView]
}>()

const actions = computed(() =>
  offeringActions(props.offering, {
    courseActive: props.course.status === 'ACTIVE',
    periodOpen: props.periodOpen,
  }),
)

const parameters = computed(() => [
  { label: 'Семестр', icon: CalendarDays, value: props.offering.academicTerm.number },
  { label: 'Академические часы', icon: Clock, value: props.offering.academicHours },
  {
    label: 'Кредиты',
    icon: GraduationCap,
    value: props.offering.credits === null ? null : formatCredits(props.offering.credits),
  },
])

const menu = computed(() =>
  actions.value.filter((item) => item.id !== 'details' && item.id !== 'activate'),
)
function trigger(id: string) {
  if (!actions.value.some((item) => item.id === id && !item.disabled)) return
  if (id === 'edit') emit('edit', props.offering)
  if (id === 'complete') emit('complete', props.offering)
  if (id === 'archive') emit('archive', props.offering)
  if (id === 'reopen') emit('reopen', props.offering)
}
</script>
<template>
  <section aria-label="Поток" class="min-w-0 space-y-3 [overflow-wrap:anywhere]">
    <article class="bg-surface border-line rounded-panel border p-3 sm:p-4">
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id="offerings-title" class="hk-section text-heading">
              {{ offering.title || offering.academicTerm.name }}
            </h2>
            <HkBadge
              :label="offeringStatusLabels[offering.status]"
              :tone="offeringStatusTones[offering.status]"
            />
          </div>
          <p class="hk-caption text-muted-ink mt-1">
            <span v-if="offering.code" class="font-mono">{{ offering.code }} · </span>
            <template v-if="offering.title">{{ offering.academicTerm.name }} · </template>
            {{ formatDate(offering.academicTerm.startDate) }} —
            {{ formatDate(offering.academicTerm.endDate) }}
          </p>
        </div>
        <HkDropdownMenu v-if="menu.some((a) => !a.disabled)" :items="menu" @select="trigger">
          <HkIconButton label="Управление потоком"><Ellipsis /></HkIconButton>
        </HkDropdownMenu>
      </div>
      <div class="mt-3 flex flex-wrap items-start gap-3">
        <HkAccordion :key="offering.id" compact title="Параметры потока" class="flex-1 basis-64">
          <template #leading><SlidersHorizontal :size="17" aria-hidden="true" /></template>
          <div class="px-2 pt-2">
            <dl class="flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:flex-wrap">
              <div
                v-for="item in parameters"
                :key="item.label"
                class="flex items-center justify-between gap-2"
              >
                <dt class="hk-caption text-muted-ink flex items-center gap-1.5">
                  <component :is="item.icon" aria-hidden="true" :size="16" class="shrink-0" />{{
                    item.label
                  }}
                </dt>
                <dd class="hk-table text-heading font-medium">
                  {{ item.value ?? 'Не указаны' }}
                </dd>
              </div>
              <div class="flex flex-wrap items-center gap-2 sm:basis-full">
                <dt class="hk-caption text-muted-ink">Формы аттестации</dt>
                <dd class="flex flex-wrap gap-1">
                  <HkBadge
                    v-for="type in offering.assessmentTypes"
                    :key="type"
                    :label="assessmentTypeLabels[type]"
                  />
                  <span v-if="!offering.assessmentTypes.length" class="hk-ui">Не указаны</span>
                </dd>
              </div>
            </dl>
            <p class="hk-caption text-muted-ink mt-2">
              Обновлён {{ formatDateTime(offering.updatedAt) }}
            </p>
          </div>
        </HkAccordion>
        <HkButton
          v-if="actions.some((a) => a.id === 'activate' && !a.disabled)"
          variant="secondary"
          size="sm"
          @click="emit('activate', offering)"
          ><template #leading><Play /></template>Открыть поток</HkButton
        >
      </div>
    </article>
    <HkNote
      v-if="!periodOpen || course.status === 'ARCHIVED' || offering.status === 'ARCHIVED'"
      tone="note"
    >
      {{
        offering.status === 'ARCHIVED'
          ? 'Поток в архиве и доступен только для просмотра.'
          : course.status === 'ARCHIVED'
            ? 'Курс в архиве: изменения потока недоступны.'
            : 'Семестр или учебный год закрыт: изменения потока недоступны.'
      }}
    </HkNote>
  </section>
</template>
