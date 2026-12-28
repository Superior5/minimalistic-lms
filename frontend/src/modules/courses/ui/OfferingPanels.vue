<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import type { CourseView, OfferingView } from '../api/coursesApi'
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
  { id: 'enrollments', label: 'Зачисления' },
  { id: 'groups', label: 'Группы' },
  { id: 'sync', label: 'Синхронизация' },
]

function panelLink(panel: OfferingPanel) {
  return {
    path: route.path,
    query: courseQuery({ ...filters.value, panel }),
  }
}
</script>

<template>
  <div class="space-y-5">
    <nav aria-label="Разделы офферинга" class="border-line flex flex-wrap gap-1 border-b">
      <RouterLink
        v-for="panel in panels"
        :key="panel.id"
        :to="panelLink(panel.id)"
        class="hk-label -mb-px border-b-2 px-3 py-2 transition-colors"
        :class="
          filters.panel === panel.id
            ? 'border-action-primary text-heading'
            : 'text-muted-ink hover:text-heading border-transparent'
        "
        :aria-current="filters.panel === panel.id ? 'page' : undefined"
      >
        {{ panel.label }}
      </RouterLink>
    </nav>

    <OfferingEnrollmentsPanel
      v-if="filters.panel === 'enrollments'"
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
