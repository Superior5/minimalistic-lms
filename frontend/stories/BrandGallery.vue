<script setup lang="ts">
import { ref } from 'vue'
import HikmaLogo from '@/shared/brand/HikmaLogo.vue'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
const busy = ref(false)
</script>
<template>
  <h1 class="hk-title text-heading">Древо мудрости</h1>
  <p>Наведите указатель на логотип или перейдите к нему клавишей Tab.</p>
  <div class="grid md:grid-cols-2 border border-line">
    <section
      v-for="theme in ['paper', 'night']"
      :key="theme"
      :data-theme="theme"
      class="p-6 space-y-6"
    >
      <h2 class="hk-section text-heading">{{ theme === 'paper' ? 'Бумага' : 'Ночь' }}</h2>
      <HikmaLogo class="w-24" />
      <a
        class="hk-trigger inline-flex min-h-(--hk-hit-target) items-center max-w-full"
        href="#loading"
      >
        <HikmaLogo horizontal class="hk-hover w-56" label="Хикма — к примеру загрузки" />
      </a>
    </section>
  </div>
  <h2 class="hk-section text-heading" id="loading">Ожидание</h2>
  <button
    class="action bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed"
    @click="busy = !busy"
  >
    {{ busy ? 'Остановить' : 'Запустить загрузку' }}
  </button>
  <HikmaLoader v-if="busy" label="Загружаем материал…" />
</template>
