<script setup lang="ts">
import { computed, ref } from 'vue'
import { HkButton } from '@/shared/ui/button'
import { HkSwitch } from '@/shared/ui/switch'
import DemoHeader from './DemoHeader.vue'
import HikmaCover from './HikmaCover.vue'
defineProps<{ motion: 'static' | 'interactive' | 'ambient' }>()
const courses = [
  {
    art: 'architecture',
    title: 'Алгоритмы и структуры данных',
    topic: 'Поиск в отсортированном массиве',
    task: 'Практикум по поиску',
    due: 'Сегодня, 18:00',
    material: 'Бинарный поиск',
    date: '18 декабря',
  },
  {
    art: 'botanical-atlas',
    title: 'Основы машинного обучения',
    topic: 'Линейная регрессия',
    task: 'Оценка точности модели',
    due: 'Завтра, 15:00',
    material: 'Метод наименьших квадратов',
    date: '17 декабря',
  },
  {
    art: 'computation',
    title: 'Архитектура вычислительных систем',
    topic: 'Иерархия памяти',
    task: 'Расчёт объёма кеша',
    due: '21 декабря',
    material: 'Как работает кеш процессора',
    date: '16 декабря',
  },
] as const
const sections = [
  { id: 'tasks', label: 'Ближайшие задания', name: 'task', date: 'due' },
  { id: 'materials', label: 'Последние материалы', name: 'material', date: 'date' },
] as const
const selected = ref('')
const moving = ref(true)
const shown = computed(() => courses.filter((c) => !selected.value || c.art === selected.value))
const standalone = window.parent === window
const lesson = new URL(
  standalone
    ? 'iframe.html?id=screens--material&viewMode=story'
    : './?path=/story/screens--material',
  location.href,
)
const globals = new URLSearchParams(location.search).get('globals')
if (globals) lesson.searchParams.set('globals', globals)
</script>
<template>
  <DemoHeader />
  <main class="mx-auto max-w-(--hk-content-max) px-(--hk-gutter) py-8 space-y-8">
    <div>
      <h1 class="hk-title text-heading">Добрый день, Амина!</h1>
      <p class="text-muted-ink mt-2 hk-body">Сегодня до 18:00 нужно сдать практикум по поиску.</p>
    </div>
    <section id="courses">
      <div class="flex flex-wrap gap-3 justify-between items-center mb-4">
        <h2 class="hk-section text-heading">Мои курсы</h2>
        <HkSwitch v-if="motion === 'ambient'" v-model="moving" label="Движение обложек" />
      </div>
      <div class="grid md:grid-cols-3 gap-6">
        <button
          v-for="(course, i) in courses"
          :key="course.art"
          type="button"
          class="text-left self-start rounded-panel cursor-pointer"
          :aria-pressed="selected === course.art"
          @click="selected = selected === course.art ? '' : course.art"
        >
          <HikmaCover :name="course.art" :phase="i * 4" :mode="moving ? motion : 'static'" />
          <span class="block hk-body font-medium text-heading mt-3">{{ course.title }}</span
          ><span class="block text-muted-ink mt-1">{{ course.topic }}</span>
        </button>
      </div>
    </section>
    <div v-if="selected" class="flex flex-wrap gap-3 items-center">
      <span role="status">{{ shown[0]?.title }}</span
      ><HkButton variant="secondary" size="sm" @click="selected = ''">Все курсы</HkButton>
    </div>
    <div class="grid lg:grid-cols-[7fr_5fr] gap-8 lg:gap-12">
      <section v-for="part in sections" :id="part.id" :key="part.id">
        <h2 class="hk-section text-heading mb-3">{{ part.label }}</h2>
        <ul>
          <li
            v-for="course in shown"
            :key="course.art"
            class="border-t border-line flex justify-between gap-3 py-3"
          >
            <div>
              <a
                v-if="course.art === 'architecture' && part.id === 'materials'"
                class="font-medium text-link underline underline-offset-4"
                :href="lesson.href"
                target="_top"
                >Бинарный поиск</a
              ><span v-else class="font-medium">{{ course[part.name] }}</span>
              <p class="hk-caption mt-1 text-muted-ink">{{ course.title }}</p>
            </div>
            <span
              class="hk-table tabular-nums shrink-0"
              :class="
                part.id === 'tasks' && course.art === 'architecture'
                  ? 'text-editorial font-medium'
                  : 'text-muted-ink'
              "
              >{{ course[part.date] }}</span
            >
          </li>
        </ul>
      </section>
    </div>
  </main>
</template>
<style scoped>
button .hk-cover {
  transition: box-shadow var(--hk-time-fast);
}
button:hover .hk-cover {
  box-shadow: 0 0 0 2px var(--hk-border-control);
}
button[aria-pressed='true'] .hk-cover {
  box-shadow: 0 0 0 3px var(--hk-brand-ink);
}
</style>
