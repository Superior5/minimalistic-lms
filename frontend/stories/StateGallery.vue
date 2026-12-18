<script setup lang="ts">
import { ref } from 'vue'
const selected = ref(true)
</script>
<template>
  <h1 class="hk-title text-heading">Контуры и состояния</h1>
  <p>Перейдите по элементам клавишей Tab. Контур фокуса отделён от заливки.</p>
  <div class="flex flex-wrap gap-4 items-center">
    <button
      class="action min-h-(--hk-control-sm) pointer-coarse:min-h-(--hk-hit-target) rounded-sm"
      :aria-pressed="selected"
      @click="selected = !selected"
    >
      {{ selected ? '✓ Выбрано' : 'Выбрать' }}
    </button>
    <button class="action" disabled>Недоступно</button>
    <label
      class="inline-flex items-center gap-2 min-h-(--hk-hit-target) px-3 rounded-control"
      :class="{ 'bg-selected': selected }"
      ><input type="checkbox" v-model="selected" />Показывать примеры</label
    >
  </div>
  <div class="bg-surface border border-line rounded-panel p-5 space-y-3 max-w-md">
    <label class="block hk-label" for="answer">Ответ</label>
    <input
      id="answer"
      class="border border-control rounded-control w-full min-h-(--hk-control-lg) px-3 text-base"
      value="сто"
      aria-invalid="true"
      aria-describedby="hint"
    />
    <p id="hint" class="bg-danger-bg text-danger-ink p-2 rounded-sm">
      Ошибка. Введите число от 0 до 100.
    </p>
  </div>
  <details class="max-w-sm" open>
    <summary class="py-3 cursor-pointer">Подсказка к ответу</summary>
    <p class="shadow-flyout bg-surface p-4 rounded-(--hk-radius-dialog)">
      Округлите результат до целого числа.
    </p>
  </details>
</template>
