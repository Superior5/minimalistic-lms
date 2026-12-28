<script setup lang="ts">
import { ref } from 'vue'
import { workspaceDefinitions } from '@/modules/space'
import { HkSwitch } from '@/shared/ui/switch'
import SpaceNavIcon from '@/pages/space/SpaceNavIcon.vue'

const motion = ref(true)
const sections = workspaceDefinitions.flatMap(({ sections }) => sections)
const items = [
  { id: 'overview', label: 'Обзор' },
  ...new Map(sections.map((section) => [section.id, section])).values(),
  { id: 'settings', label: 'Настройки' },
] as const
const current = ref('overview')
</script>

<template>
  <h1 class="hk-title text-heading">Значки разделов</h1>
  <p class="hk-body text-muted-ink my-4">
    Наведите указатель или перейдите к разделу клавишей Tab. Нажмите, чтобы выбрать раздел.
  </p>
  <HkSwitch v-model="motion" label="Движение" />
  <div class="mt-5 grid max-w-xl gap-1 sm:grid-cols-2">
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      class="hk-ui rounded-control flex items-center gap-3 px-3 py-2"
      :class="
        current === item.id ? 'is-current bg-selected text-brand' : 'text-muted-ink hover:bg-subtle'
      "
      :aria-pressed="current === item.id"
      @click="current = item.id"
    >
      <SpaceNavIcon :name="item.id" :motion="motion" />{{ item.label }}
    </button>
  </div>
</template>
