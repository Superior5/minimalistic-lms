<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'

withDefaults(defineProps<{ rows?: number }>(), { rows: 6 })
</script>

<template>
  <div class="space-y-4" aria-busy="true">
    <HikmaLoader label="Загружаем студентов…" />
    <div aria-hidden="true" class="overflow-x-auto">
      <table class="student-skeleton hk-table w-full text-left">
        <thead class="text-muted-ink">
          <tr class="border-line border-b">
            <th scope="col" class="py-3 pr-4 font-medium">Студент</th>
            <th scope="col" class="py-3 pr-4 font-medium">Email</th>
            <th scope="col" class="py-3 pr-4 font-medium">Номер студента</th>
            <th scope="col" class="py-3 pr-4 font-medium">Статус</th>
            <th scope="col" class="w-14 py-3"><span class="sr-only">Действия</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row" class="border-line border-b align-top last:border-b-0">
            <td class="py-4 pr-4">
              <HkSkeleton width="68%" height="0.875rem" />
            </td>
            <td class="py-4 pr-4">
              <HkSkeleton width="84%" height="0.8125rem" />
            </td>
            <td class="py-4 pr-4">
              <HkSkeleton width="52%" height="0.8125rem" />
            </td>
            <td class="py-4 pr-4">
              <HkSkeleton width="6.25rem" height="1.75rem" />
            </td>
            <td class="py-4">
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
  .student-skeleton thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .student-skeleton,
  .student-skeleton tbody {
    display: block;
  }
  .student-skeleton tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .student-skeleton td {
    display: block;
    padding: 0;
  }
  .student-skeleton td:first-child {
    grid-column: 1/2;
  }
  .student-skeleton td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
  }
  .student-skeleton td:nth-child(2),
  .student-skeleton td:nth-child(3),
  .student-skeleton td:nth-child(4) {
    grid-column: 1/3;
  }
}
</style>
