<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'

withDefaults(defineProps<{ active: boolean; rows?: number }>(), { rows: 6 })
</script>

<template>
  <div class="relative" aria-busy="true">
    <HikmaLoader overlay label="Загружаем студентов состава…" />
    <div aria-hidden="true" class="overflow-x-auto">
      <h2 class="hk-section text-heading mb-2">Студенты</h2>
      <table
        class="membership-skeleton hk-table w-full table-fixed [overflow-wrap:anywhere] text-left"
      >
        <thead class="text-muted-ink">
          <tr class="border-line border-b">
            <th scope="col" class="py-3 pr-4 font-medium" :class="active ? 'w-3/5' : 'w-[35%]'">
              Студент
            </th>
            <th v-if="!active" scope="col" class="py-3 pr-4 font-medium">Статус обучения</th>
            <th scope="col" class="py-3 pr-4 font-medium">Зачислен</th>
            <th v-if="!active" scope="col" class="py-3 pr-4 font-medium">Выбыл</th>
            <th scope="col" class="w-14 py-3"><span class="sr-only">Действия</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row"
            class="border-line border-b align-middle last:border-b-0"
          >
            <td class="py-3 pr-4">
              <HkSkeleton width="68%" height="0.875rem" />
              <HkSkeleton class="mt-2" width="84%" height="0.8125rem" />
            </td>
            <td v-if="!active" class="py-3 pr-4">
              <HkSkeleton width="6.25rem" height="1.75rem" />
            </td>
            <td class="py-3 pr-4">
              <HkSkeleton width="72%" height="0.8125rem" />
            </td>
            <td v-if="!active" class="py-3 pr-4">
              <HkSkeleton width="58%" height="0.8125rem" />
            </td>
            <td class="py-3">
              <div class="ml-auto w-10">
                <HkSkeleton height="2.5rem" />
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
@media (max-width: 64rem) {
  .membership-skeleton thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .membership-skeleton,
  .membership-skeleton tbody {
    display: block;
  }
  .membership-skeleton tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .membership-skeleton td {
    display: block;
    padding: 0;
  }
  .membership-skeleton td:first-child {
    grid-column: 1/2;
  }
  .membership-skeleton td:last-child:has(.ml-auto) {
    grid-column: 2/3;
    grid-row: 1/2;
  }
  .membership-skeleton td:nth-child(2),
  .membership-skeleton td:nth-child(3),
  .membership-skeleton td:nth-child(4),
  .membership-skeleton td:nth-child(5) {
    grid-column: 1/3;
  }
}
</style>
