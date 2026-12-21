<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { workspaceById, workspaceDefinitions, type WorkspaceId } from '@/modules/space'
import { HkNote } from '@/shared/ui/note'

const route = useRoute()
const title = computed(() => route.meta.title ?? 'Раздел')
const description = computed(() => route.meta.description ?? '')
const stage = computed(() => route.meta.stage)
const workspace = computed(() => {
  const id = route.meta.workspace ?? (workspaceDefinitions[0]?.id as WorkspaceId)
  return workspaceById[id] ?? workspaceDefinitions[0]!
})
</script>

<template>
  <div class="space-y-6">
    <header>
      <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
        <RouterLink :to="{ name: workspace.name }" class="text-link underline underline-offset-4">
          {{ workspace.label }}
        </RouterLink>
        <span aria-hidden="true"> / </span>
        <span>{{ title }}</span>
      </nav>
      <h1 class="hk-display text-heading mt-3">{{ title }}</h1>
      <p v-if="description" class="hk-reading text-muted-ink mt-4 max-w-(--hk-reading-max)">
        {{ description }}
      </p>
    </header>
    <HkNote tone="note" title="Раздел в разработке">
      <span class="hk-body">
        Этот раздел появится на следующем этапе{{ stage ? ` (${stage})` : '' }}.
      </span>
    </HkNote>
  </div>
</template>
