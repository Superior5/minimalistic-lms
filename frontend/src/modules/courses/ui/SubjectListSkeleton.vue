<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'

withDefaults(defineProps<{ rows?: number }>(), { rows: 6 })
</script>

<template>
  <div class="relative" aria-busy="true">
    <HikmaLoader overlay label="Загружаем дисциплины…" />
    <div aria-hidden="true" class="overflow-x-auto">
      <table
        class="subject-skeleton hk-table w-full table-fixed [overflow-wrap:anywhere] text-left"
      >
        <thead class="text-muted-ink">
          <tr class="border-line border-b">
            <th scope="col" class="w-[42%] py-3 pr-4 font-medium">Дисциплина</th>
            <th scope="col" class="w-[18%] py-3 pr-4 font-medium">Код</th>
            <th scope="col" class="py-3 pr-4 font-medium">Описание</th>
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
            </td>
            <td class="py-3 pr-4">
              <HkSkeleton width="46%" height="0.8125rem" />
            </td>
            <td class="py-3 pr-4">
              <HkSkeleton width="88%" height="0.8125rem" />
              <HkSkeleton class="mt-2" width="62%" height="0.8125rem" />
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
  .subject-skeleton thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .subject-skeleton,
  .subject-skeleton tbody {
    display: block;
  }
  .subject-skeleton tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .subject-skeleton td {
    display: block;
    padding: 0;
  }
  .subject-skeleton td:first-child {
    grid-column: 1/2;
  }
  .subject-skeleton td:last-child:has(.ml-auto) {
    grid-column: 2/3;
    grid-row: 1/2;
  }
  .subject-skeleton td:nth-child(2),
  .subject-skeleton td:nth-child(3),
  .subject-skeleton td:nth-child(4) {
    grid-column: 1/3;
  }
}
</style>
