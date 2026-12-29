<script setup lang="ts">
import { ArrowLeft, Archive, Check, Pencil, Play, RotateCcw } from 'lucide-vue-next'
import { computed } from 'vue'
import type { CourseView, OfferingView } from '../api/coursesApi'
import { formatCredits, formatDate, formatDateTime } from '../model/format'
import { offeringActions, type OfferingActionId } from '../model/offeringActions'
import { assessmentTypeLabels, offeringStatusLabels, offeringStatusTones } from '../model/status'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  course: CourseView
  offering: OfferingView
  periodOpen: boolean
}>()

const emit = defineEmits<{
  close: []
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

function can(id: OfferingActionId) {
  return actions.value.find((action) => action.id === id)?.disabled !== true
}

function trigger(id: 'edit' | 'activate' | 'complete' | 'archive' | 'reopen') {
  if (!can(id)) return
  if (id === 'edit') emit('edit', props.offering)
  else if (id === 'activate') emit('activate', props.offering)
  else if (id === 'complete') emit('complete', props.offering)
  else if (id === 'archive') emit('archive', props.offering)
  else emit('reopen', props.offering)
}
</script>

<template>
  <section aria-label="Офферинг" class="min-w-0 space-y-4">
    <HkButton type="button" variant="ghost" size="sm" @click="emit('close')">
      <template #leading><ArrowLeft /></template>
      К офферингам
    </HkButton>
    <article class="bg-surface border-line rounded-panel space-y-4 border p-4 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h2 class="hk-section text-heading [overflow-wrap:anywhere]">
            {{ offering.title || 'Офферинг курса' }}
          </h2>
          <p class="hk-caption text-muted-ink mt-1">
            {{ course.title
            }}<template v-if="offering.code"
              ><span aria-hidden="true"> · </span
              ><span class="font-mono whitespace-nowrap">{{ offering.code }}</span></template
            >
          </p>
        </div>
        <HkBadge
          class="shrink-0 whitespace-nowrap"
          :label="offeringStatusLabels[offering.status]"
          :tone="offeringStatusTones[offering.status]"
        />
      </div>

      <dl class="grid gap-3 sm:grid-cols-2">
        <div>
          <dt class="hk-label text-muted-ink">Семестр</dt>
          <dd class="hk-body mt-1">
            Семестр {{ offering.academicTerm.number }} · {{ offering.academicTerm.name }}
          </dd>
          <dd class="hk-caption text-muted-ink mt-1 tabular-nums">
            {{ formatDate(offering.academicTerm.startDate) }} —
            {{ formatDate(offering.academicTerm.endDate) }}
          </dd>
        </div>
        <div>
          <dt class="hk-label text-muted-ink">Нагрузка</dt>
          <dd class="hk-body mt-1">
            <template v-if="offering.academicHours !== null">
              {{ offering.academicHours }} ч.
            </template>
            <template v-if="offering.academicHours !== null && offering.credits !== null">
              ·
            </template>
            <template v-if="offering.credits !== null">
              {{ formatCredits(offering.credits) }} кр.
            </template>
            <template v-if="offering.academicHours === null && offering.credits === null">
              Не указана
            </template>
          </dd>
        </div>
      </dl>

      <div v-if="offering.assessmentTypes.length" class="space-y-2">
        <p class="hk-label text-muted-ink">Формы аттестации</p>
        <div class="flex flex-wrap gap-2">
          <HkBadge
            v-for="type in offering.assessmentTypes"
            :key="type"
            class="shrink-0 whitespace-nowrap"
            :label="assessmentTypeLabels[type]"
            tone="neutral"
          />
        </div>
      </div>

      <HkNote
        v-if="!periodOpen || course.status === 'ARCHIVED' || offering.status === 'ARCHIVED'"
        tone="note"
      >
        {{
          offering.status === 'ARCHIVED'
            ? 'Офферинг в архиве и доступен только для просмотра.'
            : course.status === 'ARCHIVED'
              ? 'Курс в архиве: изменения офферинга недоступны.'
              : 'Семестр или учебный год закрыт: изменения офферинга недоступны.'
        }}
      </HkNote>

      <p class="hk-caption text-muted-ink tabular-nums">
        Обновлён {{ formatDateTime(offering.updatedAt) }}
      </p>

      <div class="flex flex-wrap gap-2">
        <HkButton
          type="button"
          variant="secondary"
          :disabled="!can('edit')"
          @click="trigger('edit')"
        >
          <template #leading><Pencil /></template>
          Редактировать
        </HkButton>
        <HkButton
          v-if="offering.status === 'DRAFT'"
          type="button"
          :disabled="!can('activate')"
          @click="trigger('activate')"
        >
          <template #leading><Play /></template>
          Активировать
        </HkButton>
        <HkButton
          v-if="offering.status === 'ACTIVE'"
          type="button"
          :disabled="!can('complete')"
          @click="trigger('complete')"
        >
          <template #leading><Check /></template>
          Завершить
        </HkButton>
        <HkButton
          v-if="offering.status === 'COMPLETED'"
          type="button"
          :disabled="!can('reopen')"
          @click="trigger('reopen')"
        >
          <template #leading><RotateCcw /></template>
          Переоткрыть
        </HkButton>
        <HkButton
          v-if="offering.status === 'DRAFT' || offering.status === 'COMPLETED'"
          type="button"
          variant="danger"
          :disabled="!can('archive')"
          @click="trigger('archive')"
        >
          <template #leading><Archive /></template>
          Архивировать
        </HkButton>
      </div>
    </article>
  </section>
</template>
