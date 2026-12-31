<script setup lang="ts">
const samples = {
  display: 'Алгоритмы и структуры данных',
  title: 'Как устроены деревья поиска',
  section: 'Раздел первый. Сложность алгоритма',
  reading: 'Чем больше элементов, тем заметнее разница между способами поиска.',
  body: 'Ёж и ёлка. Йод и май — «кавычки» и TypeScript.',
  ui: 'Открыть оглавление',
  label: 'Задание на неделю',
  table: 'Ещё одна попытка · 18 из 20',
  caption: 'Обновлено в пятницу',
  code: 'Й/й Ё/ё != !== => 0/O 1/l',
}
</script>
<template>
  <h1 class="hk-title text-heading">Типографика</h1>
  <dl>
    <div
      v-for="(text, role) in samples"
      :key="role"
      class="grid gap-2 md:grid-cols-[8rem_1fr] items-baseline border-b border-line py-3"
    >
      <dt class="font-mono text-muted-ink">{{ role }}</dt>
      <dd :class="'hk-' + role" class="w-fit">{{ text }}</dd>
    </div>
  </dl>
  <article class="hk-reading max-w-(--hk-reading-max) space-y-4">
    <p class="hk-label text-editorial">Разбор алгоритма</p>
    <h2 class="hk-title text-heading font-serif">Бинарный поиск</h2>
    <p>
      Представьте, что ищете слово в словаре. Откройте его посередине и сравните слово на странице с
      искомым. Теперь можно исключить половину страниц.
    </p>
    <ol class="list-decimal pl-6">
      <li>Найдите индекс середины <code class="hk-code">mid</code>.</li>
      <li>Если значение меньше искомого, продолжайте поиск справа. Если больше — слева.</li>
    </ol>
    <a class="inline-block text-link underline mb-4" href="#middle">Как вычислить середину</a>
    <pre
      id="middle"
      tabindex="0"
      aria-label="Пример TypeScript"
      class="hk-code overflow-x-auto p-4 rounded-control"
    ><code class="font-mono"><span class="text-code-comment">// Индексы границ включены</span>
<span class="text-code-keyword font-medium">const</span> <span class="text-code-function">middle</span> = (left: number, right: number) =&gt;
  left + Math.floor((right - left) / <span class="text-code-number">2</span>)
console.log(<span class="text-code-string">'Середина'</span>, middle(0, 8))</code></pre>
    <aside class="bg-note p-4 hk-body">
      <span class="text-editorial font-medium">Важно.</span> Перед поиском отсортируйте массив.
    </aside>
  </article>
</template>
