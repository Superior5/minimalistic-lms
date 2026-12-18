<script setup lang="ts">
import { ref } from 'vue'
import HikmaLogo from '@/shared/brand/HikmaLogo.vue'
const run = ref(0)
const timings = { fast: 'Быстрый', base: 'Основной', panel: 'Панель' }
</script>
<template>
  <h1 class="hk-title text-heading">Движение</h1>
  <p class="motion-reduce:hidden">Один проход листьев и три перехода заливки.</p>
  <p class="hidden motion-reduce:block">Движение отключено в системе. Заливка меняется сразу.</p>
  <button class="action" @click="run++">Воспроизвести один раз</button>
  <HikmaLogo class="w-32" :key="run" :class="{ 'hk-hover hk-playing': run > 0 }" />
  <div
    v-for="(label, key) in timings"
    :key="key"
    class="p-4 rounded-control max-w-md"
    :class="run % 2 ? 'bg-note text-ink' : 'bg-selected text-ink'"
    :style="{
      transitionProperty: 'background-color',
      transitionDuration: 'var(--hk-time-' + key + ')',
      transitionTimingFunction: key === 'panel' ? 'var(--hk-ease-in-out)' : 'var(--hk-ease-out)',
    }"
  >
    {{ label }} · <span class="font-mono">--hk-time-{{ key }}</span>
  </div>
</template>
