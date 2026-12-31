<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/modules/auth'
import { useCoursesApi, CoursesWorkspace, StudentCoursesWorkspace } from '@/modules/courses'
import { workspaceById, workspaceDefinitions, type WorkspaceId } from '@/modules/space'
import { HkToastProvider } from '@/shared/ui/toast'

import { HkButton } from '@/shared/ui/button'
import { useRouter } from 'vue-router'
const LearningWorkspace = defineAsyncComponent(() =>
  import('@/modules/learning').then((m) => m.LearningWorkspace),
)
const api = useCoursesApi()
const router = useRouter()
const route = useRoute()
const { state } = useAuth()
const workspace = computed(() => {
  const id = route.meta.workspace ?? (workspaceDefinitions[0]?.id as WorkspaceId)
  return workspaceById[id] ?? workspaceDefinitions[0]!
})
const mode = computed<'admin' | 'teacher' | 'student'>(() =>
  workspace.value.id === 'admin'
    ? 'admin'
    : workspace.value.id === 'teacher'
      ? 'teacher'
      : 'student',
)
const canCreateCourse = computed(() => (state.user?.roles ?? []).includes('TEACHER'))
const contentId = computed(() => {
  const value = mode.value === 'student' ? route.query.enrollment : route.query.course
  return route.query.materials === '1' && typeof value === 'string' ? value : ''
})
async function loadCourse() {
  const id = contentId.value
  const course = await api.getCourse(id)
  const rows = await api.listOfferings(id, { page: 1, limit: 50 })
  for (let i = 2; i <= rows.totalPages; i++)
    rows.items.push(...(await api.listOfferings(id, { page: i, limit: 50 })).items)
  return {
    title: course.title,
    archived: course.status === 'ARCHIVED',
    offerings: rows.items
      .filter((o) => o.status === 'ACTIVE')
      .map((o) => ({
        id: o.id,
        label: [o.title || course.title, o.code, o.academicTerm.name].filter(Boolean).join(' · '),
      })),
  }
}
</script>

<template>
  <HkToastProvider v-slot="{ notify }">
    <LearningWorkspace
      v-if="contentId && state.user"
      :id="contentId"
      :key="state.user.id + mode + contentId"
      :account="state.user.id"
      :teacher="canCreateCourse"
      :mode
      :load-course="loadCourse"
    />
    <StudentCoursesWorkspace v-else-if="mode === 'student'">
      <template #materials="{ item }"
        ><HkButton
          v-if="item.status === 'ACTIVE' || item.status === 'COMPLETED'"
          variant="secondary"
          @click="
            router.push({
              query: { ...route.query, enrollment: item.enrollmentId, materials: '1' },
            })
          "
          >Открыть материалы</HkButton
        ></template
      >
    </StudentCoursesWorkspace>
    <CoursesWorkspace
      v-else
      :notify="notify"
      :mode="mode === 'admin' ? 'admin' : 'teacher'"
      :can-create-course="canCreateCourse"
      :can-assign-groups="canCreateCourse"
    >
      <template #materials="{ course }"
        ><HkButton
          variant="secondary"
          @click="router.push({ query: { ...route.query, course: course.id, materials: '1' } })"
          >Материалы курса</HkButton
        ></template
      >
    </CoursesWorkspace>
  </HkToastProvider>
</template>
