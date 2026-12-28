<script setup lang="ts">
import { ArrowLeft, Pencil, Play, Archive, RotateCcw } from 'lucide-vue-next'
import type { CourseView } from '../api/coursesApi'
import { formatDateTime } from '../model/format'
import { courseStatusLabels, courseStatusTones } from '../model/status'
import CourseCover from './CourseCover.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  course: CourseView
}>()

const emit = defineEmits<{
  close: []
  edit: [course: CourseView]
  activate: [course: CourseView]
  archive: [course: CourseView]
  restore: [course: CourseView]
}>()
</script>

<template>
  <aside aria-label="Курс" class="min-w-0 space-y-4">
    <HkButton type="button" variant="ghost" size="sm" @click="emit('close')">
      <template #leading><ArrowLeft /></template>
      К списку
    </HkButton>
    <article class="bg-surface border-line rounded-panel border p-5">
      <div class="grid gap-5 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div class="space-y-2">
          <CourseCover :cover-id="course.coverId" :color="course.color" :title="course.title" />
        </div>
        <div class="min-w-0 space-y-4">
          <div class="flex items-start justify-between gap-3">
            <h2 class="hk-section text-heading min-w-0 [overflow-wrap:anywhere]">
              {{ course.title }}
            </h2>
            <HkBadge
              :label="courseStatusLabels[course.status]"
              :tone="courseStatusTones[course.status]"
            />
          </div>
          <p class="hk-caption text-muted-ink">
            {{ course.subject.name
            }}<template v-if="course.subject.code"> · {{ course.subject.code }}</template>
          </p>
          <p v-if="course.description" class="hk-reading text-muted-ink whitespace-pre-line">
            {{ course.description }}
          </p>
          <p v-else class="hk-caption text-muted-ink">Описание не добавлено.</p>

          <HkNote v-if="course.status === 'ARCHIVED'" tone="note">
            Курс в архиве и доступен только для просмотра. Восстановление вернёт его в черновик.
          </HkNote>

          <dl class="hk-caption text-muted-ink grid gap-1">
            <div class="flex flex-wrap gap-x-2">
              <dt>Создан:</dt>
              <dd>{{ formatDateTime(course.createdAt) }}</dd>
            </div>
            <div class="flex flex-wrap gap-x-2">
              <dt>Обновлён:</dt>
              <dd>{{ formatDateTime(course.updatedAt) }}</dd>
            </div>
          </dl>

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
  </aside>
</template>
