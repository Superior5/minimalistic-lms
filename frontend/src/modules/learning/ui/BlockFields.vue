<script setup lang="ts">
import { HkTextarea } from '@/shared/ui/textarea'
import { HkInput } from '@/shared/ui/input'
import { HkCheckbox } from '@/shared/ui/checkbox'
import { HkButton } from '@/shared/ui/button'
import { HkSelect } from '@/shared/ui/select'
import { HkFormField } from '@/shared/ui/form-field'
import BlockSelect from './BlockSelect.vue'
import { computed, inject, ref } from 'vue'
import {
  alignments,
  context,
  roles,
  accepts,
  cell,
  column,
  fileTab,
  uuid,
  type Block,
} from '../model/document'
import type { S } from '../api/content'
import BlocksEditor from './BlocksEditor.vue'
import CodeInput from './CodeInput.vue'
import MediaItem from './MediaItem.vue'
import RichText from './RichText.vue'
const props = defineProps<{ block: Block; settings?: boolean }>()
const selected = ref('')
const tab = computed(() =>
  props.block.type === 'code'
    ? (props.block.files.find((f) => f.id === selected.value) ?? props.block.files[0])
    : undefined,
)
function newTab() {
  if (b.value.type !== 'code') return
  const file = fileTab()
  b.value.files.push(file)
  selected.value = file.id
}
const b = computed(() => props.block)
const lesson = inject(context)!
const preview = computed(() => {
  const block = b.value
  if (block.type !== 'image' && block.type !== 'video') return
  return lesson.files.find((f) => f.id === block.fileVersionId && accepts(block.type, f))
})
function optional(e: Event) {
  return (e.target as HTMLInputElement).value || undefined
}
function highlight(f: S['CodeFile'], e: Event) {
  const value = optional(e)
  f.highlights = value?.split(',').map((part) => {
    const [a, z] = part.trim().split('-')
    return { from: Number(a) || 0, to: Number(z ?? a) || 0 }
  })
}
</script>
<template>
  <div class="block-fields">
    <MediaItem
      v-if="preview && (b.type === 'image' || b.type === 'video')"
      :key="preview.id"
      class="edit-preview"
      :kind="b.type"
      :file="preview"
      :read="lesson.read"
      :alt="b.type === 'image' ? b.alt || preview.name : preview.name"
      preview
    />
    <div class="tools field-row">
      <HkFormField v-if="settings && b.type === 'heading'" label="Уровень заголовка"
        ><HkSelect
          size="sm"
          :options="
            Array.from({ length: 6 }, (_, i) => ({ label: 'H' + (i + 1), value: String(i + 1) }))
          "
          :model-value="String(b.level)"
          @update:model-value="b.level = Number($event)"
      /></HkFormField>
      <BlockSelect
        v-if="
          settings &&
          (b.type === 'paragraph' ||
            b.type === 'quote' ||
            b.type === 'heading' ||
            b.type === 'formula' ||
            b.type === 'image' ||
            b.type === 'video' ||
            b.type === 'embed')
        "
        v-model="b.align"
        label="Выравнивание"
        :choices="alignments"
        reset="По умолчанию"
      />
      <template v-if="settings && b.type === 'quote'"
        ><HkInput
          :model-value="b.author"
          aria-label="Автор"
          placeholder="Автор"
          @input="b.author = optional($event)" /><HkInput
          :model-value="b.source"
          aria-label="Источник"
          placeholder="Источник"
          @input="b.source = optional($event)" /><HkInput
          :model-value="b.sourceUrl"
          aria-label="Ссылка на источник"
          placeholder="https://"
          @input="b.sourceUrl = optional($event)"
      /></template>
      <BlockSelect
        v-if="settings && b.type === 'callout'"
        v-model="b.kind"
        label="Вид выноски"
        :choices="roles"
      />
      <HkInput
        v-if="settings && (b.type === 'callout' || b.type === 'code')"
        :model-value="b.title"
        aria-label="Заголовок блока"
        placeholder="Заголовок"
        @input="b.title = optional($event)"
      />
      <template v-if="b.type === 'details'"
        ><HkInput v-model="b.title" aria-label="Заголовок блока" /><HkCheckbox
          v-if="settings"
          v-model="b.expanded"
          label="Раскрыть сразу"
      /></template>
      <BlockSelect
        v-if="b.type === 'list' && settings"
        v-model="b.style"
        label="Тип списка"
        :choices="{ ordered: 'Нумерованный', unordered: 'Маркированный' }"
      />
      <HkInput
        v-if="b.type === 'formula'"
        v-model="b.latex"
        aria-label="LaTeX"
        placeholder="LaTeX"
      />
      <HkInput
        v-if="b.type === 'embed'"
        v-model="b.url"
        aria-label="Адрес видео"
        placeholder="https://"
      />
      <template v-if="'fileVersionId' in b"
        ><HkFormField label="Файл курса"
          ><HkSelect
            v-model="b.fileVersionId"
            size="sm"
            placeholder="Выберите версию"
            :options="
              lesson.files
                .filter((f) => accepts(b.type, f))
                .map((f) => ({ value: f.id, label: f.name + ' · v' + f.version }))
            "
        /></HkFormField>
        <HkButton
          v-if="lesson.openLibrary"
          variant="secondary"
          size="sm"
          @click="lesson.openLibrary(b)"
          >Выбрать в библиотеке</HkButton
        ></template
      >
      <template v-if="settings && (b.type === 'embed' || b.type === 'image' || b.type === 'video')">
        <HkInput
          inputmode="numeric"
          min="1"
          max="8192"
          :model-value="b.width?.toString()"
          placeholder="Ширина"
          aria-label="Ширина"
          @input="b.width = Number(optional($event)) || undefined"
        />
        <HkInput
          inputmode="numeric"
          min="1"
          max="8192"
          :model-value="b.height?.toString()"
          placeholder="Высота"
          aria-label="Высота"
          @input="b.height = Number(optional($event)) || undefined"
        />
      </template>
      <BlockSelect
        v-if="settings && (b.type === 'terminal' || b.type === 'output' || b.type === 'diff')"
        v-model="b.exampleId"
        :choices="
          Object.fromEntries(
            lesson.targets.filter((t) => t.type === 'code').map((t) => [t.id, t.label]),
          )
        "
        label="Связанный пример"
        reset="Без примера"
      />
      <HkInput
        v-if="b.type === 'terminal' || b.type === 'diff'"
        :model-value="b.language"
        aria-label="Язык"
        placeholder="Язык"
        @input="b.language = optional($event)"
      />
    </div>
    <HkInput
      size="sm"
      v-if="b.type === 'image'"
      v-model="b.alt"
      aria-label="Описание изображения"
      placeholder="Описание изображения"
    />
    <HkInput
      size="sm"
      v-if="
        'fileVersionId' in b || b.type === 'gallery' || b.type === 'table' || b.type === 'embed'
      "
      class="media-caption"
      v-model="b.caption"
      aria-label="Подпись"
      placeholder="Добавить подпись…"
    />
    <hr v-if="b.type === 'divider'" />
    <BlocksEditor nested v-if="'blocks' in b" v-model="b.blocks" />
    <template v-if="b.type === 'checklist' || b.type === 'list'">
      <div v-for="(item, i) in b.items" :key="item.id" class="lesson-box">
        <div class="tools field-row">
          <HkCheckbox
            v-if="'checked' in item"
            v-model="item.checked"
            label="Отмечено автором"
          /><span>Пункт {{ i + 1 }}</span
          ><HkButton variant="ghost" size="sm" v-if="!item.blocks" @click="item.blocks = []"
            >Вложить блоки</HkButton
          ><HkButton
            variant="ghost"
            size="sm"
            :disabled="b.items.length === 1"
            @click="b.items.splice(i, 1)"
          >
            Удалить пункт
          </HkButton>
        </div>
        <RichText v-model="item.content" /><BlocksEditor
          nested
          v-if="item.blocks"
          v-model="item.blocks"
        />
      </div>
      <HkButton
        variant="ghost"
        size="sm"
        :disabled="b.items.length >= 500"
        @click="
          b.type === 'list' ? b.items.push(cell()) : b.items.push({ ...cell(), checked: false })
        "
      >
        ＋ Пункт
      </HkButton>
    </template>
    <template v-if="b.type === 'columns'">
      <div class="lesson-columns">
        <div v-for="(col, i) in b.columns" :key="col.id">
          <BlocksEditor nested v-model="col.blocks" /><HkButton
            variant="ghost"
            size="sm"
            v-if="b.columns.length > 2"
            @click="b.columns.splice(i, 1)"
          >
            Удалить колонку
          </HkButton>
        </div>
      </div>
      <HkButton
        variant="ghost"
        size="sm"
        :disabled="b.columns.length >= 4"
        @click="b.columns.push(column())"
      >
        ＋ Колонка
      </HkButton>
    </template>
    <template v-if="b.type === 'table'">
      <div class="tools field-row">
        <HkCheckbox v-model="b.headerRow" label="Шапка" /><HkCheckbox
          v-model="b.headerColumn"
          label="Заголовки строк"
        />
        <HkButton
          variant="ghost"
          size="sm"
          :disabled="b.rows.length >= 200"
          @click="b.rows.push(b.rows[0]!.map(cell))"
        >
          ＋ Строка</HkButton
        ><HkButton variant="ghost" size="sm" :disabled="b.rows.length === 1" @click="b.rows.pop()"
          >− Строка</HkButton
        >
        <HkButton
          variant="ghost"
          size="sm"
          :disabled="b.rows[0]!.length >= 32"
          @click="b.rows.forEach((r) => r.push(cell()))"
        >
          ＋ Столбец</HkButton
        ><HkButton
          variant="ghost"
          size="sm"
          :disabled="b.rows[0]!.length === 1"
          @click="b.rows.forEach((r) => r.pop())"
        >
          − Столбец
        </HkButton>
      </div>
      <div class="overflow-auto" tabindex="0" role="region" aria-label="Редактирование таблицы">
        <table>
          <tbody>
            <tr v-for="row in b.rows" :key="row[0]!.id">
              <td v-for="c in row" :key="c.id">
                <BlockSelect
                  v-if="settings"
                  v-model="c.align"
                  :choices="alignments"
                  label="Выравнивание ячейки"
                  reset="Авто"
                /><RichText v-model="c.content" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <template v-if="b.type === 'gallery'">
      <div v-for="(image, i) in b.images" :key="image.id" class="lesson-box">
        <BlockFields :block="image" :settings /><HkButton
          variant="ghost"
          size="sm"
          :disabled="b.images.length === 1"
          @click="b.images.splice(i, 1)"
        >
          Удалить изображение
        </HkButton>
      </div>
      <HkButton
        variant="ghost"
        size="sm"
        :disabled="b.images.length >= 50"
        @click="b.images.push({ type: 'image', id: uuid(), fileVersionId: '' })"
      >
        ＋ Изображение
      </HkButton>
    </template>
    <template v-if="b.type === 'code'">
      <div class="tools">
        <HkButton
          v-for="(f, i) in b.files"
          :key="f.id"
          variant="ghost"
          size="sm"
          :aria-pressed="tab?.id === f.id"
          @click="selected = f.id"
          >{{ f.fileName || 'Файл ' + (i + 1) }}</HkButton
        >
        <HkButton variant="ghost" size="sm" :disabled="b.files.length >= 32" @click="newTab"
          >＋ Вкладка файла</HkButton
        >
      </div>
      <div v-for="f in tab ? [tab] : []" :key="f.id" class="code-tab">
        <div v-if="settings" class="tools">
          <HkInput
            :model-value="f.fileName"
            placeholder="Имя файла"
            aria-label="Имя файла"
            @input="f.fileName = optional($event)"
          /><HkInput
            :model-value="f.language"
            placeholder="Язык"
            aria-label="Язык"
            @input="f.language = optional($event)"
          />
          <HkCheckbox v-model="f.lineNumbers" label="Номера строк" />
          <label
            >С
            <HkInput
              inputmode="numeric"
              min="1"
              :model-value="f.startLine?.toString()"
              aria-label="Начать с"
              @input="f.startLine = Number(optional($event)) || undefined"
          /></label>
          <HkInput
            aria-label="Выделить строки"
            placeholder="Строки 1, 3-5"
            :model-value="
              f.highlights?.map((r) => (r.from === r.to ? r.from : r.from + '-' + r.to)).join(', ')
            "
            @change="highlight(f, $event)"
          />
          <HkButton
            variant="ghost"
            size="sm"
            :disabled="b.files.length === 1"
            @click="b.files.splice(b.files.indexOf(f), 1)"
          >
            Удалить вкладку
          </HkButton>
        </div>
        <CodeInput v-model="f.text" :language="f.language" :file-name="f.fileName" />
      </div>
    </template>
    <HkTextarea
      v-if="b.type === 'terminal' || b.type === 'output'"
      v-model="b.text"
      aria-label="Текст примера"
      :rows="4"
    />
    <template v-if="b.type === 'diff'">
      <HkInput
        :model-value="b.fileName"
        aria-label="Имя файла"
        placeholder="Имя файла"
        @input="b.fileName = optional($event)"
      />
      <HkCheckbox v-model="b.lineNumbers" label="Номера строк" />
      <div v-for="(line, i) in b.lines" :key="line.id" class="tools">
        <BlockSelect
          v-model="line.kind"
          label="Изменение"
          :choices="{ added: 'Добавлено', removed: 'Удалено', context: 'Контекст' }"
        /><HkInput v-model="line.text" aria-label="Строка" /><HkButton
          variant="ghost"
          size="sm"
          :disabled="b.lines.length === 1"
          @click="b.lines.splice(i, 1)"
        >
          Удалить строку
        </HkButton>
      </div>
      <HkButton
        variant="ghost"
        size="sm"
        :disabled="b.lines.length >= 5000"
        @click="b.lines.push({ ...{ kind: 'context' as const }, id: uuid(), text: '' })"
      >
        ＋ Строка
      </HkButton>
    </template>
  </div>
</template>
