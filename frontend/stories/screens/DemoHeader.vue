<script setup lang="ts">
import { ref } from 'vue'
import HikmaLogo from '@/shared/brand/HikmaLogo.vue'
const emit = defineEmits<{ practice: [] }>()
const icons = {
  courses: 'M3 4Q8 3 12 6Q16 3 21 4V19Q16 18 12 21Q8 18 3 19ZM12 6V21',
  tasks: 'M5 3H19V21H5ZM8 12L11 15L16 9',
  materials: 'M4 4V20M9 4V20M14 5L20 20',
  students:
    'M15 8a3 3 0 1 1-6 0a3 3 0 1 1 6 0M5 20a7 6 0 0 1 14 0M18 5q6 3 1 7l3 5M6 5q-6 3-1 7l-3 5',
}
const props = defineProps<{ teacher?: boolean; reading?: boolean }>()
const links = props.teacher
  ? ([
      { id: 'students', label: 'Студенты' },
      { id: 'tasks', label: 'Практикум' },
    ] as const)
  : ([
      { id: 'courses', label: 'Курсы' },
      { id: 'tasks', label: 'Задания' },
      { id: 'materials', label: 'Материалы' },
    ] as const)
const current = ref<string>(links[0].id)
function navigate(id: string) {
  current.value = id
  if (props.teacher && id === 'tasks') emit('practice')
}
</script>
<template>
  <header id="top" class="border-b border-line">
    <div
      class="mx-auto max-w-(--hk-content-max) px-(--hk-gutter) flex flex-wrap items-center gap-x-3 md:gap-x-6 lg:gap-x-12"
    >
      <a href="#top" class="hk-trigger py-3" @click="current = links[0].id"
        ><HikmaLogo horizontal class="hk-hover w-32 h-auto"
      /></a>
      <nav
        v-if="!reading"
        class="flex order-last md:order-none w-full md:w-auto justify-between md:gap-5 lg:gap-8"
      >
        <a
          v-for="item in links"
          :key="item.id"
          :href="'#' + item.id"
          :aria-current="current === item.id ? 'location' : undefined"
          @click="navigate(item.id)"
          class="flex min-h-11 md:min-h-18 gap-1 md:gap-2 items-center font-medium text-muted-ink"
        >
          <svg
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linejoin="round"
            stroke-linecap="round"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path :d="icons[item.id]" /></svg
          >{{ item.label }}</a
        >
      </nav>
      <div class="ml-auto flex items-center gap-3">
        <div class="text-right hk-table">
          <p class="font-medium">{{ teacher ? 'Тимур Орлов' : 'Амина Саидова' }}</p>
          <p class="hk-caption text-muted-ink">{{ teacher ? 'Преподаватель' : 'Студент' }}</p>
        </div>
        <span
          aria-hidden="true"
          class="rounded-full bg-selected text-brand font-medium size-10 grid place-items-center"
          >{{ teacher ? 'ТО' : 'АС' }}</span
        >
      </div>
    </div>
  </header>
</template>
<style scoped>
nav a {
  border-bottom: 2px solid transparent;
  transition:
    color var(--hk-time-fast),
    border-color var(--hk-time-fast);
}
nav a:is(:hover, :focus-visible, [aria-current]) {
  color: var(--hk-brand-ink);
}
nav a[aria-current] {
  border-color: currentColor;
}
nav svg {
  transition: transform var(--hk-time-base) var(--hk-ease-out);
}
nav a:is(:hover, :focus-visible) svg {
  transform: translateY(-2px);
}
@media (max-width: 24rem) {
  nav a {
    font: var(--hk-type-table);
  }
}
</style>
