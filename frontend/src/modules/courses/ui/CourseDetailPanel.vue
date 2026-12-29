<script setup lang="ts">
import { ArrowLeft, Pencil, Play, Archive, RotateCcw } from 'lucide-vue-next'
import type { CourseView } from '../api/coursesApi'
import { formatDateTime } from '../model/format'
import { courseStatusLabels, courseStatusTones } from '../model/status'
import CourseCover from './CourseCover.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkNote } from '@/shared/ui/note'

const props = withDefaults(
  defineProps<{
    course: CourseView
    compact?: boolean
  }>(),
  { compact: false },
)

const emit = defineEmits<{
  close: []
  edit: [course: CourseView]
  activate: [course: CourseView]
  archive: [course: CourseView]
  restore: [course: CourseView]
}>()
</script>

<template>
  <aside aria-label="Курс" class="min-w-0">
    <HkButton type="button" variant="ghost" size="sm" @click="emit('close')">
      <template #leading><ArrowLeft /></template>
      К списку
    </HkButton>

    <article
      v-if="props.compact"
      class="bg-surface border-line rounded-panel mt-3 flex flex-wrap items-center gap-3 border p-3 sm:flex-nowrap sm:p-4"
    >
      <div class="w-16 shrink-0 sm:w-20">
        <CourseCover :cover-id="course.coverId" :color="course.color" :title="course.title" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 class="hk-section text-heading min-w-0 [overflow-wrap:anywhere]">
            {{ course.title }}
          </h2>
          <HkBadge
            class="shrink-0 whitespace-nowrap"
            :label="courseStatusLabels[course.status]"
            :tone="courseStatusTones[course.status]"
          />
        </div>
        <p class="hk-caption text-muted-ink mt-1">
          {{ course.subject.name
          }}<template v-if="course.subject.code"
            ><span aria-hidden="true"> · </span
            ><span class="font-mono whitespace-nowrap">{{ course.subject.code }}</span></template
          >
        </p>
      </div>
      <div class="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
        <HkButton
          v-if="course.status !== 'ARCHIVED'"
          type="button"
          variant="ghost"
          size="sm"
          @click="emit('edit', props.course)"
        >
          <template #leading><Pencil /></template>
          Редактировать
        </HkButton>
        <HkButton
          v-if="course.status === 'DRAFT'"
          type="button"
          size="sm"
          @click="emit('activate', props.course)"
        >
          <template #leading><Play /></template>
          Активировать
        </HkButton>
        <HkButton
          v-if="course.status !== 'ARCHIVED'"
          type="button"
          variant="danger"
          size="sm"
          @click="emit('archive', props.course)"
        >
          <template #leading><Archive /></template>
          Архивировать
        </HkButton>
        <HkButton
          v-if="course.status === 'ARCHIVED'"
          type="button"
          size="sm"
          @click="emit('restore', props.course)"
        >
          <template #leading><RotateCcw /></template>
          Восстановить
        </HkButton>
      </div>
    </article>

    <article v-else class="bg-surface border-line rounded-panel mt-3 border p-4 sm:p-5">
      <div class="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 md:grid-cols-[12rem_minmax(0,1fr)]">
        <div class="md:row-span-2">
          <CourseCover :cover-id="course.coverId" :color="course.color" :title="course.title" />
        </div>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h2 class="hk-section text-heading min-w-0 [overflow-wrap:anywhere]">
              {{ course.title }}
            </h2>
            <HkBadge
              class="shrink-0 whitespace-nowrap"
              :label="courseStatusLabels[course.status]"
              :tone="courseStatusTones[course.status]"
            />
          </div>
          <p class="hk-caption text-muted-ink mt-1">
            {{ course.subject.name
            }}<template v-if="course.subject.code"
              ><span aria-hidden="true"> · </span
              ><span class="font-mono whitespace-nowrap">{{ course.subject.code }}</span></template
            >
          </p>
        </div>
        <div class="col-span-2 min-w-0 space-y-3 md:col-span-1 md:col-start-2">
          <p v-if="course.description" class="hk-reading text-muted-ink whitespace-pre-line">
            {{ course.description }}
          </p>
          <p v-else class="hk-caption text-muted-ink">Описание не добавлено.</p>

          <p class="hk-caption text-muted-ink flex flex-wrap gap-x-2 gap-y-1 tabular-nums">
            <span>Создан {{ formatDateTime(course.createdAt) }}</span>
            <span aria-hidden="true">·</span>
            <span>Обновлён {{ formatDateTime(course.updatedAt) }}</span>
          </p>

          <div class="flex flex-wrap gap-2">
            <HkButton
              v-if="course.status !== 'ARCHIVED'"
              type="button"
              variant="secondary"
              @click="emit('edit', props.course)"
            >
              <template #leading><Pencil /></template>
              Редактировать
            </HkButton>
            <HkButton
              v-if="course.status === 'DRAFT'"
              type="button"
              @click="emit('activate', props.course)"
            >
              <template #leading><Play /></template>
              Активировать
            </HkButton>
            <HkButton
              v-if="course.status !== 'ARCHIVED'"
              type="button"
              variant="danger"
              @click="emit('archive', props.course)"
            >
              <template #leading><Archive /></template>
              Архивировать
            </HkButton>
            <HkButton
              v-if="course.status === 'ARCHIVED'"
              type="button"
              @click="emit('restore', props.course)"
            >
              <template #leading><RotateCcw /></template>
              Восстановить
            </HkButton>
          </div>
        </div>
      </div>
    </article>

    <HkNote v-if="course.status === 'ARCHIVED'" tone="note" class="mt-3">
      Курс в архиве и доступен только для просмотра. Восстановление вернёт его в черновик.
    </HkNote>
  </aside>
</template>
