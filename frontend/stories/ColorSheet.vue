<script setup lang="ts">
import { ref, onMounted, useTemplateRef, computed } from 'vue'
import { groups, roles, contrast, fullHex } from './contrast'
defineProps<{ theme: 'paper' | 'night' }>()
const sheet = useTemplateRef('sheet')
const colors = ref<Record<string, string>>({})
onMounted(() => {
  if (!sheet.value) return
  const styles = getComputedStyle(sheet.value)
  colors.value = Object.fromEntries(
    roles.map((role) => [role, fullHex(styles.getPropertyValue('--hk-' + role).trim())]),
  )
})
const pairs = computed(() => (Object.keys(colors.value).length ? contrast(colors.value) : []))
</script>
<template>
  <section ref="sheet" :data-theme="theme" class="p-5 space-y-6">
    <h2 class="hk-title text-heading">{{ theme === 'paper' ? 'Бумага' : 'Ночь' }}</h2>
    <div v-for="(items, name) in groups" :key="name">
      <h3 class="hk-section mb-3">{{ name }}</h3>
      <div
        v-for="role in items"
        :key="role"
        class="flex flex-wrap items-center gap-2 py-1 hk-caption"
      >
        <span
          class="size-6 border border-line rounded-sm"
          :style="{ background: colors[role] }"
        ></span>
        <span>--hk-{{ role }}</span
        ><span class="ml-auto font-mono">{{ colors[role] }}</span>
      </div>
    </div>
    <details>
      <summary class="cursor-pointer hk-label py-3">Контраст · {{ pairs.length }} пар</summary>
      <p class="hk-caption">Цвет и фон · отношение к 1 · минимум</p>
      <p
        v-for="{ fg, bg, ratio, min } in pairs"
        :key="fg + bg"
        class="flex flex-wrap gap-2 py-2 border-b border-line hk-caption"
      >
        <span>{{ fg }} / {{ bg }}</span
        ><span class="ml-auto font-mono"
          >{{ ratio.toFixed(3) }} {{ ratio < min ? '<' : '≥' }} {{ min }}
          {{ ratio < min ? 'Ошибка' : '' }}</span
        >
      </p>
    </details>
  </section>
</template>
