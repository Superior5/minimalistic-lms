<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import DemoHeader from './DemoHeader.vue'
const chapters = [
  { id: 'order', title: 'Зачем нужна сортировка' },
  { id: 'steps', title: 'Поиск по шагам' },
  { id: 'middle', title: 'Как вычислить середину' },
  { id: 'cost', title: 'Сложность поиска' },
]
const reverseChapters = [...chapters].reverse()
const current = ref('order')
const expanded = ref(false)
function track() {
  const bottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  const chapter = reverseChapters.find(({ id }) => {
    const top = document.getElementById(id)?.getBoundingClientRect().top
    return top !== undefined && top <= innerHeight * 0.28
  })
  current.value = bottom ? 'cost' : (chapter?.id ?? 'order')
}
onMounted(() => {
  track()
  window.addEventListener('scroll', track)
  window.addEventListener('resize', track)
})
onUnmounted(() => {
  window.removeEventListener('scroll', track)
  window.removeEventListener('resize', track)
})
</script>
<template>
  <DemoHeader reading />
  <main class="mx-auto max-w-[70rem] px-(--hk-gutter) py-8 lg:py-12">
    <p class="text-editorial hk-table mb-4">
      Алгоритмы и структуры данных <span aria-hidden="true">→</span> Поиск
    </p>
    <h1 class="hk-display text-heading mb-6">Бинарный поиск</h1>
    <div class="grid lg:grid-cols-[minmax(0,1fr)_14rem] gap-6 lg:gap-12 items-start">
      <nav
        aria-label="Оглавление"
        class="sticky top-0 bg-page border-y lg:border-0 border-line lg:py-3 lg:col-start-2 lg:row-start-1 lg:top-6"
      >
        <button
          type="button"
          class="lg:hidden min-h-12 items-center w-full text-left flex justify-between font-medium"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          Оглавление <span aria-hidden="true">{{ expanded ? '−' : '+' }}</span>
        </button>
        <p class="hidden lg:block hk-label text-editorial">В этом материале</p>
        <ul class="mt-3 lg:block" :class="{ hidden: !expanded }">
          <li v-for="chapter in chapters" :key="chapter.id">
            <a
              :href="'#' + chapter.id"
              :aria-current="current === chapter.id ? 'location' : undefined"
              class="block border-l-2 border-line py-2 pl-3 text-muted-ink hover:text-link"
              @click="expanded = false"
              >{{ chapter.title }}</a
            >
          </li>
        </ul>
      </nav>
      <article class="hk-reading max-w-(--hk-reading-max) min-w-0 space-y-8">
        <p>
          Как найти число среди тысячи значений за десять сравнений? Посмотрим на середину массива.
          Если мы знаем, в каком порядке идут числа, одного сравнения хватит, чтобы исключить
          половину вариантов.
        </p>
        <section id="order">
          <h2 class="hk-section text-heading">Зачем нужна сортировка</h2>
          <p>
            Пусть числа идут по возрастанию. Если в середине стоит 8, то слева от неё все числа не
            больше 8. Искать там 13 бессмысленно. Мы можем сразу перенести левую границу за
            середину.
          </p>
          <aside class="hk-body bg-note border-l-2 border-leaf p-4">
            <strong class="text-editorial font-medium">Важно.</strong> В массиве
            <code>[13, 8, 21]</code> такой шаг отбросит ответ. Перед поиском убедитесь, что массив
            отсортирован.
          </aside>
        </section>
        <section id="steps">
          <h2 class="hk-section text-heading">Поиск по шагам</h2>
          <p>
            Найдём 13 в массиве <code>[2, 4, 6, 8, 13, 17, 21]</code>. Индексы начинаются с нуля.
            Обе границы входят в диапазон.
          </p>
          <ol class="list-decimal pl-6 space-y-2 marker:text-editorial">
            <li>
              Берём индексы от 0 до 6. В середине, на позиции 3, стоит 8. Оставляем позиции с 4 по
              6.
            </li>
            <li>
              На позиции 5 стоит 17. Это больше 13, поэтому сдвигаем правую границу на позицию 4.
            </li>
            <li>Обе границы равны 4. Здесь стоит 13. Возвращаем индекс 4.</li>
          </ol>
          <a class="block text-link underline underline-offset-4" href="#middle"
            >Как вычислить середину</a
          >
        </section>
        <section id="middle">
          <h2 class="hk-section text-heading">Как вычислить середину</h2>
          <p>
            Прибавим к левой границе половину расстояния до правой. Округление вниз даёт целый
            индекс <code>mid</code>. Если границы пересеклись, диапазон пуст и функция вернёт
            <code>-1</code>.
          </p>
          <pre
            tabindex="0"
            aria-label="Пример TypeScript"
            class="hk-code rounded-control overflow-x-auto p-4"
          ><code class="font-mono"><span class="text-code-comment">// Массив отсортирован по возрастанию</span>
<span class="text-code-keyword">function</span> <span class="text-code-function">binarySearch</span>(a: number[], target: number): number {
  <span class="text-code-keyword">let</span> left = <span class="text-code-number">0</span>
  <span class="text-code-keyword">let</span> right = a.length - <span class="text-code-number">1</span>
  <span class="text-code-keyword">while</span> (left &lt;= right) {
    <span class="text-code-keyword">const</span> mid = left + Math.<span class="text-code-function">floor</span>((right - left) / <span class="text-code-number">2</span>)
    <span class="text-code-keyword">const</span> value = a[mid]!
    <span class="text-code-keyword">if</span> (value === target) <span class="text-code-keyword">return</span> mid
    <span class="text-code-keyword">if</span> (value &lt; target) left = mid + <span class="text-code-number">1</span>
    <span class="text-code-keyword">else</span> right = mid - <span class="text-code-number">1</span>
  }
  <span class="text-code-keyword">return</span> <span class="text-code-number">-1</span>
}</code></pre>
        </section>
        <section id="cost">
          <h2 class="hk-section text-heading">Сложность поиска</h2>
          <p>
            После каждого промаха остаётся не больше половины элементов. Для 1 000 чисел достаточно
            10 шагов, для 2 000 — 11. Время поиска в худшем случае растёт как
            <code>O(log₂ n)</code>, а дополнительная память остаётся постоянной.
          </p>
        </section>
        <footer
          class="border-t border-line pt-4 flex justify-between gap-6 hk-ui text-link underline underline-offset-4"
        >
          <a href="#middle">← Назад к коду</a><a href="#exercise">К упражнению →</a>
        </footer>
        <div id="exercise" tabindex="-1" class="space-y-3">
          <h3 class="font-medium">Проверьте себя</h3>
          <p>
            Какие позиции проверит функция, если вместо 13 искать 12? Проследите, в какой момент
            левая граница станет больше правой.
          </p>
        </div>
      </article>
    </div>
  </main>
</template>
<style scoped>
section > * + * {
  margin-top: var(--hk-space-4);
}
section,
#exercise {
  scroll-margin-top: 5rem;
}
:is(p, aside) code {
  font: var(--hk-type-code);
  background: var(--hk-code-bg);
  padding: 2px 4px;
  border-radius: var(--hk-radius-sm);
}
#exercise:target {
  background: var(--hk-bg-subtle);
  outline: 0.5rem solid var(--hk-bg-subtle);
}
nav a[aria-current] {
  border-color: var(--hk-brand-ink);
  color: var(--hk-brand-ink);
  font-weight: 500;
}
nav a {
  transition:
    color var(--hk-time-fast),
    border-color var(--hk-time-fast);
}
</style>
