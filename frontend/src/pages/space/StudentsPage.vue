<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/modules/auth'
import { workspaceById, workspaceDefinitions, type WorkspaceId } from '@/modules/space'
import { StudentsWorkspace } from '@/modules/students'
import { HkToastProvider } from '@/shared/ui/toast'

const route = useRoute()
const { state } = useAuth()
const workspace = computed(() => {
  const id = route.meta.workspace ?? (workspaceDefinitions[0]?.id as WorkspaceId)
  return workspaceById[id] ?? workspaceDefinitions[0]!
})
const mode = computed(() => (workspace.value.id === 'admin' ? 'admin' : 'teacher'))
</script>

<template>
  <HkToastProvider v-slot="{ notify }">
    <StudentsWorkspace :notify="notify" :mode="mode" :current-user-id="state.user?.id" />
  </HkToastProvider>
</template>
