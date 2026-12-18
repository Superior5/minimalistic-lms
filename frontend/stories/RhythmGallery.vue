<script setup lang="ts">
const rows = [
  { name: 'Ася Ёлкина', score: 98, status: 'Зачтено', tone: 'bg-success-bg text-success-ink' },
  {
    name: 'Марат Александровский-Вознесенский',
    score: 72,
    status: 'На проверке',
    tone: 'bg-info-bg text-info-ink',
  },
  { name: 'Инна Майская', score: 57, status: 'Доработка', tone: 'bg-warning-bg text-warning-ink' },
]
</script>
<template>
  <h1 class="hk-title text-heading">Ритм и сетка</h1>
  <p>Рабочая ширина до 90rem · 4, 8 или 12 колонок</p>
  <div class="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-2">
    <span
      v-for="n in 12"
      :key="n"
      class="text-center bg-selected py-4"
      :class="n > 8 ? 'hidden lg:block' : n > 4 ? 'hidden md:block' : ''"
      >{{ n }}</span
    >
  </div>
  <p class="hk-reading max-w-(--hk-reading-max) border-b border-control pb-2">
    Мера строки — до 68ch. Текст занимает часть рабочей области, чтобы взгляд легко находил начало
    следующей строки.
  </p>
  <h2 class="hk-section text-heading">Отступы</h2>
  <div class="flex items-end flex-wrap gap-4">
    <div
      v-for="n in [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20]"
      :key="n"
      class="hk-caption text-center"
    >
      <div
        class="bg-primary w-6 mx-auto mb-2"
        :style="{ height: 'var(--hk-space-' + n + ')' }"
      ></div>
      {{ n * 4 }} px
    </div>
  </div>
  <table class="hk-table w-full table-fixed text-left tabular-nums">
    <caption class="hk-section text-heading text-left pb-4">
      Результаты практикума
    </caption>
    <thead>
      <tr>
        <th>Участник</th>
        <th class="w-16">Баллы</th>
        <th class="w-28">Статус</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.name" class="border-t border-line h-(--hk-row-height)">
        <td class="py-2 pr-3">{{ row.name }}</td>
        <td>{{ row.score }}</td>
        <td>
          <span class="inline-block px-2 py-1 rounded-sm" :class="row.tone">{{ row.status }}</span>
        </td>
      </tr>
    </tbody>
  </table>
</template>
