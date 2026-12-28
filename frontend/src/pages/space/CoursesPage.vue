<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/modules/auth'
import { CoursesWorkspace, StudentCoursesWorkspace } from '@/modules/courses'
import { workspaceById, workspaceDefinitions, type WorkspaceId } from '@/modules/space'
import { HkToastProvider } from '@/shared/ui/toast'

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
</script>

<template>
  <HkToastProvider v-slot="{ notify }">
    <StudentCoursesWorkspace v-if="mode === 'student'" />
    <CoursesWorkspace
      v-else
      :notify="notify"
      :mode="mode === 'admin' ? 'admin' : 'teacher'"
      :can-create-course="canCreateCourse"
      :can-assign-groups="canCreateCourse"
    />
  </HkToastProvider>
</template>
