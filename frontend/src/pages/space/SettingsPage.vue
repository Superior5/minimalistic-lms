<script setup lang="ts">
import { ref } from 'vue'
import { Moon, Sun, RotateCw } from 'lucide-vue-next'
import { useSettings } from '@/modules/settings'
import HikmaBand from '@/shared/brand/HikmaBand.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import { borders, flowers } from '@/shared/brand/ornaments'
import { HkButton } from '@/shared/ui/button'
import { HkSwitch } from '@/shared/ui/switch'

const { state, setTheme, setMotion, setBorder, setFlower } = useSettings()
const replay = ref(0)
</script>
<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <header>
      <h1 class="hk-display text-heading">Настройки</h1>
      <p class="text-muted-ink hk-caption mt-2">
        Изменения сохраняются автоматически в этом браузере.
      </p>
    </header>
    <HikmaOrnament :replay="replay" />
    <section
      class="border-line bg-surface rounded-panel flex flex-wrap items-center justify-between gap-5 border p-5"
      aria-label="Оформление"
    >
      <fieldset class="min-w-0">
        <legend class="hk-label text-heading mb-3">Тема</legend>
        <div class="flex flex-wrap gap-3">
          <label
            v-for="(label, value) in { paper: 'Бумага', night: 'Ночь' }"
            :key="value"
            class="option"
          >
            <input
              type="radio"
              name="theme"
              :checked="state.theme === value"
              @change="setTheme(value)"
            />
            <Sun v-if="value === 'paper'" :size="18" aria-hidden="true" /><Moon
              v-else
              :size="18"
              aria-hidden="true"
            />{{ label }}
          </label>
        </div>
      </fieldset>
      <div class="space-y-2">
        <HkSwitch
          :model-value="state.motion"
          label="Движение элементов"
          @update:model-value="setMotion"
        />
        <p class="hk-caption text-muted-ink">Переходы между страницами и анимация виньеток</p>
      </div>
    </section>
    <fieldset class="min-w-0">
      <legend class="text-heading hk-section">Орнамент границ</legend>
      <p class="hk-caption text-muted-ink mt-1">Под шапкой и вдоль бокового меню</p>
      <div class="choices">
        <label v-for="(label, value) in borders" :key="value" class="option">
          <span class="sample"><HikmaBand :pattern="value" /></span>
          <input
            type="radio"
            name="border"
            :checked="state.border === value"
            @change="setBorder(value)"
          />{{ label }}
        </label>
      </div>
    </fieldset>
    <fieldset class="min-w-0">
      <legend class="text-heading hk-section">Виньетка</legend>
      <p class="hk-caption text-muted-ink mt-1">На стыке границ и под заголовками</p>
      <div class="choices">
        <label v-for="(label, value) in flowers" :key="value" class="option">
          <span class="sample"><HikmaOrnament :flower="value" still /></span>
          <input
            type="radio"
            name="flower"
            :checked="state.flower === value"
            @change="setFlower(value)"
          />{{ label }}
        </label>
      </div>
    </fieldset>
    <div class="border-line border-t pt-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="hk-label text-heading">Предпросмотр</p>
        <HkButton variant="ghost" size="sm" :disabled="!state.motion" @click="replay++"
          ><template #leading><RotateCw /></template>Повторить анимацию</HkButton
        >
      </div>
      <div class="relative mt-3 flex h-12 items-center justify-center">
        <HikmaBand :pattern="state.border" />
        <HikmaOrnament :replay="replay" preview joint class="bg-page absolute w-12" />
      </div>
    </div>
  </div>
</template>
<style scoped>
.choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
  gap: var(--hk-space-3);
  margin-top: var(--hk-space-4);
}
.option {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: var(--hk-space-2);
  background: var(--hk-bg-surface);
  cursor: pointer;
  padding: var(--hk-space-3) var(--hk-space-4);
  border: 1px solid var(--hk-border-subtle);
  border-radius: var(--hk-radius-control);
  color: var(--hk-text-heading);
  font: var(--hk-type-ui);
}
.option:hover {
  border-color: var(--hk-border-control);
}
.option:has(:checked) {
  background: var(--hk-bg-selected);
  border-color: var(--hk-brand-ink);
}
.option:has(:focus-visible) {
  outline: 2px solid var(--hk-focus-ring);
  outline-offset: 3px;
}
input {
  accent-color: var(--hk-brand-ink);
  width: 1rem;
  height: 1rem;
}
.sample {
  width: 100%;
  height: 2.25rem;
  display: grid;
  align-items: center;
}
.sample .band {
  opacity: 0.68;
}
</style>
