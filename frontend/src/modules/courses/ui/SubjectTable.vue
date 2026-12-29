<script setup lang="ts">
import { Pencil } from 'lucide-vue-next'
import type { SubjectView } from '../api/coursesApi'
import { HkIconButton } from '@/shared/ui/icon-button'

defineProps<{
  subjects: readonly SubjectView[]
}>()

const emit = defineEmits<{
  edit: [subject: SubjectView]
}>()
</script>

<template>
  <div class="overflow-x-auto">
    <table class="subjects-table hk-table w-full table-fixed [overflow-wrap:anywhere] text-left">
      <caption class="sr-only">
        Дисциплины
      </caption>
      <thead class="text-muted-ink">
        <tr class="border-line border-b">
          <th scope="col" class="w-[42%] py-3 pr-4 font-medium">Дисциплина</th>
          <th scope="col" class="w-[18%] py-3 pr-4 font-medium">Код</th>
          <th scope="col" class="py-3 pr-4 font-medium">Описание</th>
          <th scope="col" class="w-14 py-3">
            <span class="sr-only">Действия</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="subject in subjects"
          :key="subject.id"
          class="border-line border-b align-middle last:border-b-0"
        >
          <th scope="row" class="py-3 pr-4 font-medium text-heading">
            <button
              type="button"
              class="text-link [overflow-wrap:anywhere] text-left underline underline-offset-4"
              @click="emit('edit', subject)"
            >
              {{ subject.name }}
            </button>
          </th>
          <td data-label="Код" class="py-3 pr-4">
            <span v-if="subject.code" class="font-mono whitespace-nowrap">{{ subject.code }}</span>
            <span v-else class="text-muted-ink">—</span>
          </td>
          <td data-label="Описание" class="py-3 pr-4">
            <span class="text-muted-ink line-clamp-2">{{ subject.description || '—' }}</span>
          </td>
          <td class="py-3 text-right">
            <HkIconButton
              :label="'Редактировать дисциплину — ' + subject.name"
              @click="emit('edit', subject)"
            >
              <Pencil />
            </HkIconButton>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
@media (max-width: 64rem) {
  .subjects-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .subjects-table,
  .subjects-table tbody {
    display: block;
  }
  .subjects-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .subjects-table th,
  .subjects-table td {
    display: block;
    padding: 0;
  }
  .subjects-table th[scope='row'] {
    grid-column: 1/2;
  }
  .subjects-table td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
    text-align: right;
  }
  .subjects-table td[data-label]::before {
    content: attr(data-label) ': ';
    color: var(--hk-text-secondary);
    font: var(--hk-type-label);
  }
  .subjects-table td[data-label] {
    grid-column: 1/3;
  }
}
</style>
