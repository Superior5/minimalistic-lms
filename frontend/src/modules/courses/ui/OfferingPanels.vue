<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { useCoursesApi, type CourseView, type OfferingView } from '../api/coursesApi'
import { courseQuery, parseCourseQuery, type OfferingPanel } from '../model/query'
import OfferingEnrollmentsPanel from './OfferingEnrollmentsPanel.vue'
import OfferingGroupsPanel from './OfferingGroupsPanel.vue'
import OfferingSyncPanel from './OfferingSyncPanel.vue'

const props = defineProps<{
  course: CourseView
  offering: OfferingView
  mode: 'admin' | 'teacher'
  canAssignGroups: boolean
  periodOpen: boolean
  notify: (message: string) => void
}>()

const route = useRoute()
const filters = computed(() => parseCourseQuery(route.query))
const panels: readonly { id: OfferingPanel; label: string }[] = [
  { id: 'enrollments', label: 'Студенты' },
  { id: 'groups', label: 'Группы' },
  { id: 'sync', label: 'Изменения' },
]

const api = useCoursesApi()
const editable = computed(
  () =>
    props.periodOpen &&
    props.course.status !== 'ARCHIVED' &&
    ['DRAFT', 'ACTIVE'].includes(props.offering.status),
)
const { data: preview, isError: previewFailed } = useQuery({
  queryKey: computed(() => ['courses', 'enrollment-diff', props.course.id, props.offering.id]),
  retry: false,
  queryFn: () => api.enrollmentDiff(props.course.id, props.offering.id),
  enabled: computed(() => editable.value && filters.value.panel !== 'sync'),
})
const { data: groups } = useQuery({
  queryKey: computed(() => ['courses', 'offering-groups', props.course.id, props.offering.id]),
  retry: false,
  queryFn: () => api.offeringGroups(props.course.id, props.offering.id),
  enabled: computed(() => filters.value.panel !== 'groups'),
})
const activeGroups = computed(() => groups.value?.filter((group) => !group.endedAt).length)
const studentGroups = computed(
  () =>
    new Map(
      editable.value && !previewFailed.value
        ? preview.value?.items.map((item) => [
            item.student.id,
            item.grounds.map((ground) => ground.groupCode).join(', '),
          ])
        : [],
    ),
)
const counts = computed(() => ({
  groups: activeGroups.value,
  enrollments: preview.value?.items.filter((item) => item.currentStatus === 'ACTIVE').length,
  sync: preview.value ? preview.value.summary.add + preview.value.summary.remove : undefined,
}))
function panelLink(panel: OfferingPanel) {
  return {
    path: route.path,
    query: courseQuery({ ...filters.value, panel }),
  }
}
</script>

<template>
  <div class="space-y-3">
    <div
      v-if="editable && offering.status === 'DRAFT'"
      class="bg-subtle rounded-panel p-3 hk-caption space-y-2"
    >
      <strong class="text-heading">Подготовка потока</strong>
      <ol class="flex flex-wrap gap-x-4 gap-y-1">
        <li>✓ Поток создан</li>
        <li>
          <RouterLink
            v-if="canAssignGroups"
            class="text-link underline underline-offset-4"
            :to="panelLink('groups')"
            >{{ activeGroups ? '✓ Группа добавлена' : '1. Добавьте группу' }}</RouterLink
          ><span v-else>1. Зачислите студентов</span>
        </li>
        <li>
          <RouterLink class="text-link underline underline-offset-4" :to="panelLink('enrollments')"
            >2. Проверьте студентов</RouterLink
          >
        </li>
        <li>
          {{
            course.status === 'DRAFT'
              ? '3. Активируйте курс, затем откройте поток'
              : '3. Откройте поток'
          }}
        </li>
      </ol>
    </div>
    <nav aria-label="Разделы потока" class="border-line flex flex-wrap gap-1 border-b">
      <RouterLink
        v-for="panel in panels"
        :key="panel.id"
        :to="panelLink(panel.id)"
        class="hk-caption sm:hk-label whitespace-nowrap -mb-px border-b-2 px-1 py-3 sm:px-3 transition-colors"
        :class="
          filters.panel === panel.id
            ? 'border-action-primary text-heading'
            : 'text-muted-ink hover:text-heading border-transparent'
        "
        :aria-current="filters.panel === panel.id ? 'page' : undefined"
      >
        {{ panel.label
        }}<span
          v-if="panel.id === 'enrollments' && counts.enrollments !== undefined"
          class="sr-only"
          >, активных:</span
        >
        <span
          v-if="counts[panel.id] !== undefined"
          class="ml-1 tabular-nums"
          :class="
            panel.id === 'sync' && counts.sync
              ? 'bg-selected text-heading rounded-control px-1.5 font-semibold'
              : ''
          "
          >{{ counts[panel.id] }}</span
        >
      </RouterLink>
    </nav>
    <RouterLink
      v-if="editable && !previewFailed && filters.panel !== 'sync' && preview && counts.sync"
      :to="panelLink('sync')"
      class="bg-selected rounded-control text-heading hk-caption flex flex-wrap items-center justify-between gap-2 px-3 py-2"
    >
      <span
        >Есть изменения в составе.
        <span class="whitespace-nowrap">Зачислить: {{ preview.summary.add }}</span> ·
        <span class="whitespace-nowrap">Исключить: {{ preview.summary.remove }}</span></span
      >
      <span class="text-link underline underline-offset-4">Проверить изменения →</span>
    </RouterLink>

    <RouterLink
      v-if="editable && previewFailed && filters.panel !== 'sync'"
      class="hk-caption text-link block underline"
      :to="panelLink('sync')"
      >Не удалось сверить состав. Проверить ещё раз →</RouterLink
    >
    <OfferingEnrollmentsPanel
      v-if="filters.panel === 'enrollments'"
      :student-groups="studentGroups"
      :course="props.course"
      :offering="props.offering"
      :mode="props.mode"
      :period-open="props.periodOpen"
      :notify="props.notify"
    />
    <OfferingGroupsPanel
      v-else-if="filters.panel === 'groups'"
      :course="props.course"
      :offering="props.offering"
      :can-assign-groups="props.canAssignGroups"
      :period-open="props.periodOpen"
      :notify="props.notify"
    />
    <OfferingSyncPanel
      v-else
      :course="props.course"
      :offering="props.offering"
      :period-open="props.periodOpen"
      :notify="props.notify"
    />
  </div>
</template>
