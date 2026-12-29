<script setup lang="ts">
import { Ellipsis } from 'lucide-vue-next'
import type { CourseView } from '../api/coursesApi'
import type { CoursesPage } from '../api/coursesApi'
import { courseStatusLabels, courseStatusTones } from '../model/status'
import CourseCover from './CourseCover.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'

const props = defineProps<{
  courses: CoursesPage['items']
  admin: boolean
  selectedId?: string
}>()

const emit = defineEmits<{
  select: [course: CourseView, offeringId?: string]
  edit: [course: CourseView]
  activate: [course: CourseView]
  archive: [course: CourseView]
  restore: [course: CourseView]
}>()

interface CourseAction {
  id: string
  label: string
  disabled?: boolean
  danger?: boolean
  separatorBefore?: boolean
}

function actionsFor(course: CourseView): CourseAction[] {
  const items: CourseAction[] = [
    { id: 'details', label: 'Открыть' },
    { id: 'edit', label: 'Редактировать', disabled: course.status === 'ARCHIVED' },
  ]
  if (course.status === 'DRAFT')
    items.push({ id: 'activate', label: 'Активировать', separatorBefore: true })
  if (course.status !== 'ARCHIVED')
    items.push({
      id: 'archive',
      label: 'Архивировать',
      danger: true,
      separatorBefore: course.status === 'ACTIVE',
    })
  if (course.status === 'ARCHIVED')
    items.push({ id: 'restore', label: 'Восстановить', separatorBefore: true })
  return items
}

function selectAction(course: CourseView, id: string) {
  if (id === 'details') emit('select', course)
  else if (id === 'edit') emit('edit', course)
  else if (id === 'activate') emit('activate', course)
  else if (id === 'archive') emit('archive', course)
  else if (id === 'restore') emit('restore', course)
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="courses-table hk-table w-full table-fixed [overflow-wrap:anywhere] text-left">
      <caption class="sr-only">
        Курсы
      </caption>
      <thead class="text-muted-ink">
        <tr class="border-line border-b">
          <th scope="col" class="w-[41%] py-3 pr-4 font-medium">Курс</th>
          <th scope="col" class="w-[17%] py-3 pr-4 font-medium">Статус</th>
          <th scope="col" class="py-3 pr-4 font-medium">Открытые потоки · студенты</th>
          <th scope="col" class="w-14 py-3">
            <span class="sr-only">Действия</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="course in courses"
          :key="course.id"
          class="border-line border-b align-middle last:border-b-0"
          :class="course.id === props.selectedId ? 'bg-subtle' : ''"
        >
          <th scope="row" class="py-3 pr-4 font-medium text-heading">
            <div class="flex items-center gap-3">
              <div class="w-14 shrink-0">
                <CourseCover
                  :cover-id="course.coverId"
                  :color="course.color"
                  :title="course.title"
                />
              </div>
              <div class="min-w-0">
                <button
                  type="button"
                  class="text-link [overflow-wrap:anywhere] text-left underline underline-offset-4"
                  :aria-current="course.id === props.selectedId ? 'true' : undefined"
                  @click="emit('select', course)"
                >
                  {{ course.title }}
                </button>
                <span class="hk-caption text-muted-ink mt-1 block font-normal">
                  {{ course.title === course.subject.name ? '' : course.subject.name
                  }}<template v-if="course.subject.code"
                    ><span v-if="course.title !== course.subject.name" aria-hidden="true"> · </span
                    ><span class="font-mono whitespace-nowrap">{{
                      course.subject.code
                    }}</span></template
                  >
                </span>
                <span v-if="admin" class="hk-caption text-muted-ink block">{{
                  course.ownerName
                }}</span>
              </div>
            </div>
          </th>
          <td data-label="Статус" class="py-3 pr-4">
            <HkBadge
              class="shrink-0 whitespace-nowrap"
              :label="courseStatusLabels[course.status]"
              :tone="courseStatusTones[course.status]"
            />
          </td>
          <td data-label="Открытые потоки" class="py-3 pr-4">
            <span v-if="!course.openOfferings?.length" class="hk-caption text-muted-ink"
              >Нет открытых потоков</span
            >
            <button
              v-for="flow in course.openOfferings"
              :key="flow.id"
              type="button"
              class="text-link block py-1 text-left underline underline-offset-4"
              @click="emit('select', course, flow.id)"
            >
              {{ flow.name }} ·
              <span class="tabular-nums"
                ><span class="sr-only">Студентов: </span>{{ flow.students }}</span
              >
            </button>
          </td>
          <td class="py-3 text-right">
            <HkDropdownMenu :items="actionsFor(course)" @select="selectAction(course, $event)">
              <HkIconButton :label="'Действия — ' + course.title">
                <Ellipsis />
              </HkIconButton>
            </HkDropdownMenu>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
@media (max-width: 64rem) {
  .courses-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .courses-table,
  .courses-table tbody {
    display: block;
  }
  .courses-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .courses-table th,
  .courses-table td {
    display: block;
    padding: 0;
  }
  .courses-table th[scope='row'] {
    grid-column: 1/2;
  }
  .courses-table td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
    text-align: right;
  }
  .courses-table td[data-label]::before {
    content: attr(data-label) ': ';
    color: var(--hk-text-secondary);
    font: var(--hk-type-label);
  }
  .courses-table td[data-label] {
    grid-column: 1/3;
  }
}
</style>
