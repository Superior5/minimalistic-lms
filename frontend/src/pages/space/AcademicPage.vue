<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/modules/auth'
import { AcademicWorkspace } from '@/modules/academic'
import { workspaceById, workspaceDefinitions, type WorkspaceId } from '@/modules/space'
import { HkToastProvider } from '@/shared/ui/toast'

const route = useRoute()
const { state } = useAuth()
const workspace = computed(() => {
  const id = route.meta.workspace ?? (workspaceDefinitions[0]?.id as WorkspaceId)
  return workspaceById[id] ?? workspaceDefinitions[0]!
})
const canManage = computed(
  () => workspace.value.id === 'admin' && (state.user?.roles.includes('ADMIN') ?? false),
)
</script>

<template>
  <HkToastProvider v-slot="{ notify }">
    <AcademicWorkspace
      :notify="notify"
      :can-manage="canManage"
      :workspace-label="workspace.label"
      :workspace-route="workspace.name"
    />
  </HkToastProvider>
</template>
