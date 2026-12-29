<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'

withDefaults(defineProps<{ rows?: number }>(), { rows: 6 })
</script>

<template>
  <div class="relative" aria-busy="true">
    <HikmaLoader overlay label="Загружаем курсы…" />
    <div aria-hidden="true" class="overflow-x-auto">
      <table class="course-skeleton hk-table w-full table-fixed [overflow-wrap:anywhere] text-left">
        <thead class="text-muted-ink">
          <tr class="border-line border-b">
            <th scope="col" class="w-[41%] py-3 pr-4 font-medium">Курс</th>
            <th scope="col" class="w-[17%] py-3 pr-4 font-medium">Статус</th>
            <th scope="col" class="py-3 pr-4 font-medium">Открытые потоки · студенты</th>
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
              <HkSkeleton class="mt-2" width="48%" height="0.8125rem" />
            </td>
            <td class="py-3 pr-4">
              <HkSkeleton width="6rem" height="1.75rem" />
            </td>
            <td class="py-3 pr-4">
              <HkSkeleton width="76%" height="0.8125rem" />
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
  .course-skeleton thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .course-skeleton,
  .course-skeleton tbody {
    display: block;
  }
  .course-skeleton tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .course-skeleton td {
    display: block;
    padding: 0;
  }
  .course-skeleton td:first-child {
    grid-column: 1/2;
  }
  .course-skeleton td:last-child:has(.ml-auto) {
    grid-column: 2/3;
    grid-row: 1/2;
  }
  .course-skeleton td:nth-child(2),
  .course-skeleton td:nth-child(3),
  .course-skeleton td:nth-child(4) {
    grid-column: 1/3;
  }
}
</style>
