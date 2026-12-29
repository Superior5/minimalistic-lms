<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'

withDefaults(defineProps<{ rows?: number }>(), { rows: 5 })
</script>

<template>
  <div class="relative" aria-busy="true">
    <HikmaLoader overlay label="Загружаем зачисления…" />
    <div aria-hidden="true" class="overflow-x-auto">
      <table
        class="enrollment-skeleton hk-table w-full table-fixed [overflow-wrap:anywhere] text-left"
      >
        <thead class="text-muted-ink">
          <tr class="border-line border-b">
            <th scope="col" class="w-[40%] py-3 pr-4 font-medium">Студент</th>
            <th scope="col" class="w-[18%] py-3 pr-4 font-medium">Статус</th>
            <th scope="col" class="w-[22%] py-3 pr-4 font-medium">Индивидуальное правило</th>
            <th scope="col" class="py-3 pr-4 font-medium">Обновлён</th>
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
              <HkSkeleton width="64%" height="0.875rem" />
              <HkSkeleton class="mt-2" width="48%" height="0.8125rem" />
            </td>
            <td class="py-3 pr-4">
              <HkSkeleton width="5.5rem" height="1.75rem" />
            </td>
            <td class="py-3 pr-4">
              <HkSkeleton width="70%" height="1.75rem" />
            </td>
            <td class="py-3 pr-4">
              <HkSkeleton width="78%" height="0.8125rem" />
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
  .enrollment-skeleton thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .enrollment-skeleton,
  .enrollment-skeleton tbody {
    display: block;
  }
  .enrollment-skeleton tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .enrollment-skeleton td {
    display: block;
    padding: 0;
  }
  .enrollment-skeleton td:first-child {
    grid-column: 1/2;
  }
  .enrollment-skeleton td:last-child:has(.ml-auto) {
    grid-column: 2/3;
    grid-row: 1/2;
  }
  .enrollment-skeleton td:nth-child(2),
  .enrollment-skeleton td:nth-child(3),
  .enrollment-skeleton td:nth-child(4),
  .enrollment-skeleton td:nth-child(5) {
    grid-column: 1/3;
  }
}
</style>
