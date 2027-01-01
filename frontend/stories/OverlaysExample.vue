<script setup lang="ts">
import { ref } from 'vue'
import { Bookmark, ChevronDown, Copy, Pencil, Trash2 } from 'lucide-vue-next'
import { HkDialog } from '@/shared/ui/dialog'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkTooltip } from '@/shared/ui/tooltip'
import { HkToastProvider } from '@/shared/ui/toast'
import { HkButton } from '@/shared/ui/button'
import { HkDatePicker } from '@/shared/ui/date-picker'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkSelect } from '@/shared/ui/select'
import { HkFormField } from '@/shared/ui/form-field'
import { topics } from './choices'
defineProps<{ kind: string }>()
const theme = ref(''),
  open = ref(false),
  draft = ref(''),
  saved = ref(''),
  command = ref(''),
  starred = ref(false),
  dateStart = ref('2026-09-01'),
  dateEnd = ref(''),
  archivedDate = ref('2026-06-30')
const items = [
  { id: 'copy', icon: Copy, label: 'Создать копию' },
  { id: 'edit', icon: Pencil, label: 'Редактировать', disabled: true },
  { id: 'remove', icon: Trash2, label: 'Удалить', danger: true, separatorBefore: true },
]
let sequence = 0
function series(notify: (message: string) => void) {
  for (let i = 0; i < 8; i++) {
    const number = ++sequence
    notify(
      number % 2
        ? 'Материал №' + number + ' сохранён'
        : 'Материал №' + number + ' добавлен в подборку «Алгоритмы и структуры данных»',
    )
  }
}
function save(notify: (message: string) => void) {
  saved.value = draft.value
  open.value = false
  notify('Тема сохранена')
}
</script>
<template>
  <div class="flex flex-wrap gap-2">
    <HkButton
      v-for="(label, value) in { '': 'Как в каталоге', paper: 'Бумага', night: 'Ночь' }"
      :key="value"
      size="sm"
      :variant="theme === value ? 'primary' : 'ghost'"
      :aria-pressed="theme === value"
      @click="theme = String(value)"
      >{{ label }}</HkButton
    >
  </div>
  <div
    class="p-6 rounded-panel border border-line space-y-4 max-w-3xl"
    :data-theme="theme || undefined"
  >
    <HkToastProvider v-if="kind === 'Dialog'" v-slot="{ notify }">
      <p>
        Тема практикума · {{ topics.find((item) => item.value === saved)?.label || 'Не выбрана' }}
      </p>
      <HkDialog
        v-model:open="open"
        title="Тема практикума"
        description="Выберите раздел для следующего занятия."
      >
        <template #trigger><HkButton @click="draft = saved">Выбрать тему</HkButton></template>
        <HkFormField label="Раздел"><HkSelect v-model="draft" :options="topics" /></HkFormField>
        <template #actions
          ><HkButton variant="ghost" @click="open = false">Отмена</HkButton
          ><HkButton :disabled="!draft" @click="save(notify)">Сохранить</HkButton></template
        >
      </HkDialog>
    </HkToastProvider>
    <template v-else-if="kind === 'DropdownMenu'">
      <div class="text-right">
        <HkDropdownMenu
          :items
          @select="(id) => (command = items.find((item) => item.id === id)?.label || '')"
        >
          <HkButton variant="secondary"
            >Действия<template #trailing><ChevronDown /></template
          ></HkButton>
        </HkDropdownMenu>
      </div>
      <p role="status">
        {{ command ? 'Выбрано — ' + command : 'Выберите команду для черновика' }}
      </p></template
    >
    <template v-else-if="kind === 'Tooltip'">
      <HkTooltip text="Вернитесь к этому месту из закладок"
        ><HkIconButton
          label="Закладка"
          variant="secondary"
          :aria-pressed="starred"
          @click="starred = !starred"
          ><Bookmark :fill="starred ? 'currentColor' : 'none'" /></HkIconButton
      ></HkTooltip>
      <p>
        {{
          starred
            ? 'Закладка добавлена'
            : 'Наведите указатель или перейдите к закладке с клавиатуры'
        }}
      </p>
    </template>
    <template v-else-if="kind === 'DatePicker'">
      <form class="max-w-md space-y-5" novalidate @submit.prevent>
        <HkFormField label="Дата начала" hint="Откройте календарь и выберите день" required>
          <HkDatePicker v-model="dateStart" name="startDate" />
        </HkFormField>
        <HkFormField label="Дата окончания" hint="Доступны даты с 1 по 30 сентября 2026 года">
          <HkDatePicker
            v-model="dateEnd"
            name="endDate"
            placeholder="Выберите дату"
            min-date="2026-09-01"
            max-date="2026-09-30"
          />
        </HkFormField>
        <HkFormField label="Архивная дата">
          <HkDatePicker :model-value="archivedDate" disabled />
        </HkFormField>
        <p role="status">Начало: {{ dateStart || '—' }} · окончание: {{ dateEnd || '—' }}</p>
      </form>
    </template>
    <HkToastProvider v-else v-slot="{ notify }">
      <p>
        До четырёх уведомлений видны одновременно. Остальные ждут своей очереди. Наведите указатель
        или нажмите F8 для паузы.
      </p>
      <div class="flex flex-wrap gap-3">
        <HkButton @click="notify('Черновик сохранён')">Сохранить черновик</HkButton>
        <HkButton variant="secondary" @click="notify('Ссылка скопирована')"
          >Скопировать ссылку</HkButton
        >
        <HkButton variant="secondary" @click="series(notify)">Показать 8 уведомлений</HkButton>
      </div></HkToastProvider
    >
  </div>
</template>
