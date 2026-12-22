<script setup lang="ts">
import { provide, ref } from 'vue'
import { flowers, ornamentKey } from '@/shared/brand/ornaments'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import { HkButton } from '@/shared/ui/button'
import { HkSwitch } from '@/shared/ui/switch'
import { prefersReducedMotion } from '@/shared/config/motion'
const slow = ref(false)
const replay = ref(0)
const playing = ref(!prefersReducedMotion())
provide(ornamentKey, {
  flower: 'rosette',
  get motion() {
    return playing.value
  },
})
function restart() {
  playing.value = true
  replay.value++
}
</script>
<template>
  <div class="gallery">
    <header>
      <h1 class="hk-display text-heading">Распускание виньеток</h1>
      <p class="text-muted-ink hk-body mt-3">
        Увеличенный рисунок и разделитель в масштабе интерфейса
      </p>
    </header>
    <div class="flex flex-wrap items-center gap-5">
      <HkButton @click="restart">Повторить</HkButton>
      <HkButton variant="secondary" @click="playing = false">Без движения</HkButton>
      <HkSwitch v-model="slow" label="Замедлить в 4 раза" @update:model-value="restart" />
    </div>
    <div class="models" :key="replay">
      <section v-for="(label, flower) in flowers" :key="flower">
        <h2 class="hk-section text-heading">{{ label }}</h2>
        <HikmaOrnament class="large" joint preview :flower="flower" :speed="slow ? 0.25 : 1" />
        <HikmaOrnament preview :flower="flower" :speed="slow ? 0.25 : 1" />
      </section>
    </div>
  </div>
</template>
<style scoped>
.gallery {
  max-width: 72rem;
  margin: auto;
  padding: clamp(1rem, 4vw, 3rem);
  display: grid;
  gap: 2rem;
  color: var(--hk-text-primary);
}
.models {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: 1rem;
}
section {
  padding: 1.25rem;
  border-radius: var(--hk-radius-panel);
  background: var(--hk-bg-surface);
  border: 1px solid var(--hk-border-subtle);
  text-align: center;
}
.large :deep(svg) {
  height: 12rem;
  width: 12rem;
  margin: 1.25rem auto;
}
</style>
