<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Ellipsis, ChevronDown } from 'lucide-vue-next'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkFormField } from '@/shared/ui/form-field'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkInput } from '@/shared/ui/input'
import { HkSelect } from '@/shared/ui/select'
import { HkSkeleton } from '@/shared/ui/skeleton'
import { HkTextarea } from '@/shared/ui/textarea'
import { HkToastProvider } from '@/shared/ui/toast'
import DemoHeader from './DemoHeader.vue'
const props = defineProps<{ loading: boolean; fieldError: boolean }>()
const statuses = [
  { value: 'review', label: 'На проверке', tone: 'info' },
  { value: 'done', label: 'Зачтено', tone: 'success' },
  { value: 'revise', label: 'На доработке', tone: 'warning' },
  { value: 'waiting', label: 'Не сдано', tone: 'neutral' },
] as const
const filters = [{ value: 'all', label: 'Все статусы' }, ...statuses]
function work(name: string, state: (typeof statuses)[number]['value'], score: number | null) {
  return { name, state, score, comment: '' }
}
type Work = ReturnType<typeof work>
const rows = ref([
  work('Абдуллина Лейла Ринатовна', 'review', null),
  work('Белов Егор Андреевич', 'done', 18),
  work('Власова Полина Денисовна', 'revise', 9),
  work('Ганиев Марат Юсупович', 'done', 20),
  work('Ёлкина Дарья Олеговна', 'waiting', null),
  work('Зайцев Артём Сергеевич', 'revise', 0),
  work('Исаева Софья Романовна', 'review', null),
  work('Кузнецова-Рождественская Александра Константиновна', 'done', 17),
  work('Миронов Фёдор Ильич', 'done', 16),
  work('Саидова Амина Руслановна', 'review', null),
  work('Фомин Лев Игоревич', 'waiting', null),
  work('Яковлева Анна Павловна', 'done', 19),
])
const search = ref(''),
  filter = ref('all'),
  expanded = ref(false)
const normalize = (s: string) => s.toLowerCase().trim().replaceAll('ё', 'е')
const results = computed(() =>
  rows.value.filter(
    (row) =>
      (filter.value === 'all' || filter.value === row.state) &&
      normalize(row.name).includes(normalize(search.value)),
  ),
)
function reset() {
  search.value = ''
  filter.value = 'all'
}
const open = ref(false),
  active = ref<Work>(),
  state = ref(''),
  comment = ref('')
const error = computed(() =>
  props.fieldError && !comment.value.trim() ? 'Добавьте комментарий к работе.' : '',
)
// Reopening during the previous exit needs a fresh Reka focus scope.
const editSession = ref(0)
function edit(row: Work) {
  editSession.value++
  active.value = row
  state.value = row.state
  comment.value = row.comment
  open.value = true
}
function save(notify: (message: string) => void) {
  const status = statuses.find((s) => s.value === state.value)
  if (!active.value || !status || error.value) return
  active.value.state = status.value
  active.value.comment = comment.value
  open.value = false
  notify('Изменения сохранены')
}
watch(
  open,
  (value) => {
    if (!value && active.value) {
      const trigger = document.getElementById('row-' + rows.value.indexOf(active.value))
      const target = trigger ?? document.getElementById('student-search')
      target?.focus()
    }
  },
  { flush: 'post' },
)
</script>
<template>
  <DemoHeader teacher @practice="expanded = true" />
  <main
    class="mx-auto max-w-(--hk-content-max) px-(--hk-gutter) py-8 grid lg:grid-cols-12 gap-6 lg:gap-10 items-start"
  >
    <aside id="tasks" class="lg:sticky lg:top-8 lg:col-span-3 lg:border-r border-line lg:pr-6">
      <button
        type="button"
        class="lg:hidden flex justify-between w-full font-medium py-3 border-y border-line"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        Практикум по поиску <ChevronDown aria-hidden="true" :class="{ 'rotate-180': expanded }" />
      </button>
      <div class="lg:block space-y-4 pt-4 lg:pt-0" :class="{ hidden: !expanded }">
        <p class="hk-label text-editorial">Алгоритмы и структуры данных</p>
        <h2 class="hk-section text-heading">Практикум по поиску</h2>
        <p>
          Реализуйте бинарный поиск и проверьте его на пустом массиве и на массиве с повторяющимися
          числами.
        </p>
        <dl class="border-t border-line pt-4 space-y-3 hk-table">
          <div>
            <dt class="text-muted-ink">Срок сдачи</dt>
            <dd class="font-medium">18 декабря, 18:00</dd>
          </div>
          <div>
            <dt class="text-muted-ink">Максимальный балл</dt>
            <dd class="font-medium">20</dd>
          </div>
        </dl>
      </div>
    </aside>
    <section id="students" class="lg:col-span-9 min-w-0">
      <h1 class="hk-title text-heading">Группа ИВТ-23-1</h1>
      <p class="mt-2 text-muted-ink">Практикум по поиску · 12 студентов</p>
      <div class="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_12rem_auto] gap-3 items-end my-6">
        <HkFormField class="max-md:col-span-2" id="student-search" label="Поиск по имени"
          ><HkInput v-model="search" type="search" placeholder="Фамилия, имя или отчество"
        /></HkFormField>
        <HkFormField label="Статус работы"
          ><HkSelect v-model="filter" :options="filters"
        /></HkFormField>
        <HkButton variant="ghost" :disabled="!search && filter === 'all'" @click="reset"
          >Сбросить</HkButton
        >
      </div>
      <div v-if="loading" role="status" aria-busy="true">
        <span class="sr-only">Загрузка работ</span><HkSkeleton :lines="10" height="2.5rem" />
      </div>
      <template v-else>
        <p v-if="!results.length" role="status" class="py-8 border-t border-line">
          Никого не нашли. Измените запрос или сбросьте фильтры.
        </p>
        <table v-else class="w-full hk-table text-left">
          <thead class="text-muted-ink">
            <tr>
              <th>Студент</th>
              <th>Статус</th>
              <th class="text-right">Баллы</th>
              <th class="w-14"><span class="sr-only">Действия</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in results"
              :key="row.name"
              class="border-y border-line hover:bg-subtle focus-within:bg-subtle"
            >
              <th scope="row" class="pr-3 wrap-anywhere">{{ row.name }}</th>
              <td>
                <template v-for="s in statuses" :key="s.value"
                  ><HkBadge v-if="s.value === row.state" :tone="s.tone" :label="s.label"
                /></template>
              </td>
              <td class="tabular-nums text-right">
                <span v-if="row.score === null" class="text-muted-ink"
                  ><span aria-hidden="true">—</span><span class="sr-only">Нет оценки</span></span
                ><template v-else>{{ row.score }}</template>
              </td>
              <td class="text-right">
                <HkDropdownMenu
                  :items="[{ id: 'open', label: 'Открыть работу' }]"
                  @select="edit(row)"
                  ><HkIconButton :id="'row-' + rows.indexOf(row)" :label="'Действия — ' + row.name"
                    ><Ellipsis /></HkIconButton
                ></HkDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
      <HkToastProvider v-slot="{ notify }">
        <HkDialog
          :key="editSession"
          v-model:open="open"
          title="Практикум по поиску"
          :description="active?.name"
        >
          <HkFormField label="Состояние работы"
            ><HkSelect v-model="state" :options="statuses"
          /></HkFormField>
          <HkFormField label="Комментарий" :error="error" :required="fieldError"
            ><HkTextarea :rows="5" v-model="comment"
          /></HkFormField>
          <template #actions
            ><HkButton variant="ghost" @click="open = false">Отмена</HkButton
            ><HkButton :disabled="!!error" @click="save(notify)">Сохранить</HkButton></template
          >
        </HkDialog></HkToastProvider
      >
    </section>
  </main>
</template>
<style scoped>
th {
  font-weight: 500;
  padding-block: 0.75rem;
}
tbody tr {
  height: var(--hk-row-height);
  transition: background-color var(--hk-time-fast);
}
@media (max-width: 47.99rem) {
  thead {
    position: absolute;
    clip-path: inset(100%);
  }
  table,
  tbody {
    display: block;
  }
  tbody tr {
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: 0.5rem;
    height: auto;
    padding-block: 0.75rem;
    align-items: center;
    border-bottom: 0;
  }
  th {
    grid-column: 1/3;
    padding: 0;
  }
  td:last-child {
    grid-column: 3;
    grid-row: 1/3;
  }
  td:nth-child(3)::before {
    content: 'Баллы ';
    color: var(--hk-text-secondary);
  }
}
</style>
