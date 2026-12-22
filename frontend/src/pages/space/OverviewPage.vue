<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuth } from '@/modules/auth'
import { roleLabels, workspaceById, workspaceDefinitions, type WorkspaceId } from '@/modules/space'
import { HkBadge } from '@/shared/ui/badge'
import { HkNote } from '@/shared/ui/note'

const route = useRoute()
const { state } = useAuth()
const roles = computed(() => state.user?.roles ?? [])
const workspace = computed(() => {
  const id = route.meta.workspace ?? (workspaceDefinitions[0]?.id as WorkspaceId)
  return workspaceById[id] ?? workspaceDefinitions[0]!
})
const sections = computed(() => workspace.value.sections)
const denied = computed(() => route.query.denied === '1')
const fullName = computed(
  () =>
    [state.user?.firstName, state.user?.lastName].filter(Boolean).join(' ') ||
    state.user?.email ||
    '',
)
</script>

<template>
  <div class="space-y-8">
    <header>
      <p class="hk-label text-editorial">Хикма</p>
      <h1 class="hk-display text-heading mt-3">{{ workspace.label }}</h1>
      <p class="hk-reading text-muted-ink mt-4 max-w-(--hk-reading-max)">
        {{ workspace.description }}
      </p>
      <p class="hk-body text-muted-ink mt-2">
        Здравствуйте, {{ fullName }}. Здесь собраны разделы этого режима работы.
      </p>
    </header>

    <HkNote v-if="denied" tone="warning" role="alert">
      Недостаточно прав для выбранного раздела.
    </HkNote>

    <section aria-labelledby="space-sections-title">
      <h2 id="space-sections-title" class="hk-section text-heading">Разделы</h2>
      <div v-if="sections.length" class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article
          v-for="section in sections"
          :key="section.id"
          class="bg-surface border-line rounded-panel flex flex-col border p-5"
        >
          <div class="flex items-start justify-between gap-3">
            <h3 class="hk-section text-heading">{{ section.label }}</h3>
            <HkBadge v-if="section.comingSoon" label="Скоро" tone="neutral" />
          </div>
          <p class="hk-body text-muted-ink mt-2">{{ section.description }}</p>
          <p v-if="section.comingSoon" class="hk-caption text-muted-ink mt-4">
            {{ section.stage }}
          </p>
          <RouterLink
            :to="section.path"
            class="hk-ui text-link mt-4 inline-flex underline underline-offset-4"
          >
            Открыть
          </RouterLink>
        </article>
      </div>
      <p v-else class="hk-body text-muted-ink mt-3">
        Новые разделы появятся в следующих обновлениях.
      </p>
    </section>

    <section aria-labelledby="space-account-title">
      <h2 id="space-account-title" class="hk-section text-heading">Аккаунт</h2>
      <div class="bg-surface border-line rounded-panel mt-4 border p-5">
        <p class="hk-table font-medium text-heading">{{ fullName }}</p>
        <p class="hk-caption text-muted-ink mt-1">{{ state.user?.email }}</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <HkBadge v-for="role in roles" :key="role" :label="roleLabels[role]" tone="neutral" />
        </div>
      </div>
    </section>
  </div>
</template>
