<script setup lang="ts">
import { ArrowLeft, Ellipsis, Play, RotateCcw } from 'lucide-vue-next'
import type { CourseView } from '../api/coursesApi'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'
import { courseStatusLabels, courseStatusTones } from '../model/status'
import CourseCover from './CourseCover.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{ course: CourseView }>()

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

    <article class="bg-surface border-line rounded-panel mt-3 border p-4 sm:p-5">
      <div class="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 md:grid-cols-[8rem_minmax(0,1fr)]">
        <div class="md:row-span-2">
          <CourseCover :cover-id="course.coverId" :color="course.color" :title="course.title" />
        </div>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h2 class="hk-section text-heading min-w-0 [overflow-wrap:anywhere]">
              {{ course.title }}
            </h2>
            <div class="flex items-center gap-2">
              <HkBadge
                class="shrink-0 whitespace-nowrap"
                :label="courseStatusLabels[course.status]"
                :tone="courseStatusTones[course.status]"
              /><HkDropdownMenu
                v-if="course.status !== 'ARCHIVED'"
                :items="[
                  { id: 'edit', label: 'Редактировать' },
                  { id: 'archive', label: 'Архивировать', danger: true },
                ]"
                @select="$event === 'edit' ? emit('edit', course) : emit('archive', course)"
              >
                <HkIconButton label="Управление курсом"><Ellipsis /></HkIconButton>
              </HkDropdownMenu>
            </div>
          </div>
          <p class="hk-caption text-muted-ink mt-1">
            {{ course.title === course.subject.name ? '' : course.subject.name
            }}<template v-if="course.subject.code"
              ><span v-if="course.title !== course.subject.name" aria-hidden="true"> · </span
              ><span class="font-mono whitespace-nowrap">{{ course.subject.code }}</span></template
            >
          </p>
        </div>
        <div class="col-span-2 min-w-0 space-y-3 md:col-span-1 md:col-start-2">
          <p v-if="course.description" class="hk-reading text-muted-ink whitespace-pre-line">
            {{ course.description }}
          </p>

          <div v-if="course.status !== 'ACTIVE'" class="flex flex-wrap gap-2">
            <HkButton
              v-if="course.status === 'DRAFT'"
              type="button"
              @click="emit('activate', props.course)"
            >
              <template #leading><Play /></template>
              Активировать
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
