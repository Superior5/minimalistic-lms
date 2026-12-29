<script setup lang="ts">
import { HkAccordion } from '@/shared/ui/accordion'
import { ref } from 'vue'
import { HkCheckbox } from '@/shared/ui/checkbox'
import { HkSwitch } from '@/shared/ui/switch'
import { HkSelect } from '@/shared/ui/select'
import { HkFormField } from '@/shared/ui/form-field'
import { HkBadge } from '@/shared/ui/badge'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSkeleton } from '@/shared/ui/skeleton'
import { HkNote } from '@/shared/ui/note'
import { HkButton } from '@/shared/ui/button'
import { topics } from './choices'
defineProps<{ kind: string }>()
const checked = ref(true),
  mixed = ref(true),
  all = ref(false),
  topic = ref(''),
  busy = ref(true)
const scores = [
  ['Ася Ёлкина', 100, 'success', 'Зачтено'],
  ['Марат Александровский-Вознесенский', 72, 'info', 'На проверке'],
  ['Инна Майская', 7, 'warning', 'Доработка'],
  ['Лев Ильин', 0, 'danger', 'Просрочено'],
] as const
</script>
<template>
  <HkAccordion v-if="kind === 'Accordion'" title="Параметры потока" class="max-w-xl">
    <p class="p-3">Первый семестр · 72 академических часа</p>
  </HkAccordion>
  <div v-else-if="kind === 'Checkbox'" class="grid justify-items-start gap-2">
    <HkCheckbox v-model="checked" label="Отмечать прочитанные главы" />
    <HkCheckbox v-model="all" v-model:indeterminate="mixed" label="Все главы" />
    <HkCheckbox label="Приложения" disabled />
  </div>
  <div v-else-if="kind === 'Switch'" class="grid justify-items-start gap-2">
    <HkSwitch v-model="checked" label="Показывать номера строк" />
    <HkSwitch label="Автоматическая проверка" disabled />
  </div>
  <div v-else-if="kind === 'Select'" class="max-w-md space-y-6">
    <HkFormField label="Тема" hint="Один раздел на практикум" required
      ><HkSelect v-model="topic" :options="topics" placeholder="Выберите тему"
    /></HkFormField>
    <HkFormField label="Следующий раздел"><HkSelect :options="[]" /></HkFormField>
  </div>
  <div v-else-if="kind === 'Note'" class="grid max-w-xl gap-4">
    <HkNote title="Временный пароль">
      Если вы вошли с временным паролем, Хикма попросит задать новый.
    </HkNote>
    <HkNote tone="info" role="status">Сессия истекла. Войдите снова.</HkNote>
    <HkNote tone="success" role="status">Пароль изменён. Войдите с новым паролем.</HkNote>
    <HkNote tone="warning" title="Проверьте поле">Комментарий обязателен.</HkNote>
    <HkNote tone="danger" role="alert">Неверный email или пароль.</HkNote>
  </div>
  <template v-else-if="kind === 'Badge'">
    <HkBadge label="Черновик" />
    <div
      v-for="compact in [true, false]"
      :key="String(compact)"
      :class="compact ? 'max-w-md' : 'w-full'"
    >
      <table class="hk-table w-full max-w-2xl table-fixed text-left tabular-nums">
        <caption class="hk-section text-heading text-left pb-4">
          {{
            compact ? 'Узкая колонка' : 'Рабочая область'
          }}
        </caption>
        <thead>
          <tr>
            <th>Участник</th>
            <th class="text-right w-16 pr-3">Баллы</th>
            <th class="w-28">Статус</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="[name, score, tone, label] in scores"
            :key="name"
            class="h-(--hk-row-height) border-t border-line"
          >
            <td class="py-2">{{ name }}</td>
            <td class="text-right pr-3">{{ score }}</td>
            <td><HkBadge :tone :label /></td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
  <div v-else class="max-w-md space-y-4">
    <HkButton variant="secondary" @click="busy = !busy">{{
      busy ? 'Завершить загрузку' : 'Повторить загрузку'
    }}</HkButton>
    <HkLoadingRegion :pending="busy" class="space-y-4">
      <template #loading>
        <HikmaLoader label="Загружаем главу…" />
        <HkSkeleton height="8rem" />
        <HkSkeleton :lines="3" height="1rem" />
      </template>
      <span role="status">Глава доступна</span>
      <p class="hk-section">Бинарный поиск</p>
    </HkLoadingRegion>
  </div>
</template>
