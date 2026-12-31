<script setup lang="ts">
import { computed, ref, nextTick } from 'vue'
import {
  GripVertical,
  Plus,
  Type,
  Heading,
  Quote,
  List,
  ListChecks,
  Lightbulb,
  ChevronsDown,
  Columns2,
  Table,
  Sigma,
  Asterisk,
  Minus,
  Code,
  GitCompare,
  Terminal,
  SquareEqual,
  Image,
  Images,
  Music,
  Film,
  FileText,
  Paperclip,
  Video,
} from 'lucide-vue-next'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkButton } from '@/shared/ui/button'
import { HkInput } from '@/shared/ui/input'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkDialog } from '@/shared/ui/dialog'
import {
  roles,
  duplicate,
  make,
  kinds,
  names,
  type Kind,
  type Block,
  type Inline,
} from '../model/document'
import { decode } from '../model/rich'
import BlockFields from './BlockFields.vue'
import RichText from './RichText.vue'
defineProps<{ nested?: boolean }>()
const grid = ref<HTMLElement>()
function navigate(by: number) {
  const buttons = Array.from(grid.value?.querySelectorAll('button') ?? [])
  if (!buttons.length) return
  const index = buttons.findIndex((b) => b === document.activeElement)
  buttons[
    index < 0 ? (by > 0 ? 0 : buttons.length - 1) : (index + by + buttons.length) % buttons.length
  ]?.focus()
}
const blocks = defineModel<Block[]>({ required: true })

const icons = {
  paragraph: Type,
  heading: Heading,
  quote: Quote,
  list: List,
  checklist: ListChecks,
  callout: Lightbulb,
  details: ChevronsDown,
  columns: Columns2,
  table: Table,
  formula: Sigma,
  footnote: Asterisk,
  divider: Minus,
  code: Code,
  diff: GitCompare,
  terminal: Terminal,
  output: SquareEqual,
  image: Image,
  gallery: Images,
  audio: Music,
  video: Film,
  pdf: FileText,
  file: Paperclip,
  embed: Video,
}
const menu = ref<{ index: number; replace: boolean }>(),
  settings = ref(''),
  search = ref(''),
  source = ref<number>()
const options = computed(() =>
  kinds.filter((k) =>
    (names[k] + ' ' + k).toLowerCase().includes(search.value.trim().toLowerCase()),
  ),
)
function show(index: number, replace = false) {
  search.value = ''
  menu.value = { index, replace }
}
function action(id: string, i: number) {
  const b = blocks.value[i]!
  if (id === 'settings') settings.value = settings.value === b.id ? '' : b.id
  if (id === 'copy') blocks.value.splice(i + 1, 0, duplicate(b))
  if (id === 'delete') blocks.value.splice(i, 1)
  if (id === 'up' || id === 'down') move(i, i + (id === 'up' ? -1 : 1))
}
function move(i: number, to: number) {
  if (to >= 0 && to < blocks.value.length) blocks.value.splice(to, 0, blocks.value.splice(i, 1)[0]!)
}
function drop(i: number) {
  if (source.value !== undefined) move(source.value, i)
  source.value = undefined
}
const views = new Map<string, InstanceType<typeof RichText>>()
async function focus(id: string, offset = 0) {
  await nextTick()
  const view = views.get(id)
  if (view) view.place(offset)
  else
    document
      .getElementById('edit-' + id)
      ?.querySelector<HTMLElement>('.ProseMirror,input,textarea,[role=combobox]')
      ?.focus()
}
function merge(i: number) {
  const before = blocks.value[i - 1],
    current = blocks.value[i]
  if (!before || !current || !('content' in before) || !('content' in current)) return
  const offset = decode(before.content).content.size
  before.content = [...before.content, ...current.content]
  blocks.value.splice(i, 1)
  void focus(before.id, offset)
}
function add(i: number, type: Kind, replace = false, level?: number, content: Inline[] = []) {
  const b = make(type)
  if (b.type === 'heading' && level) b.level = level
  if ('content' in b) b.content = content
  if (replace && blocks.value[i]) b.id = blocks.value[i].id
  blocks.value.splice(i, replace ? 1 : 0, b)
  menu.value = undefined
  settings.value = type === 'heading' ? b.id : ''
  void focus(b.id)
}
function insert(type: Kind) {
  if (menu.value) add(menu.value.index, type, menu.value.replace)
}
</script>
<template>
  <div class="edit-list">
    <section
      v-for="(b, i) in blocks"
      :id="'edit-' + b.id"
      :key="b.id"
      class="edit-block"
      :data-block="b.type"
      :data-level="b.type === 'heading' ? b.level : undefined"
      @dragover.prevent
      @drop.stop.prevent="drop(i)"
    >
      <div class="block-controls">
        <HkIconButton size="sm" variant="ghost" label="Добавить после блока" @click="show(i + 1)"
          ><Plus
        /></HkIconButton>
        <HkDropdownMenu
          :items="[
            ...(['divider', 'footnote', 'checklist', 'columns', 'file', 'pdf', 'audio'].includes(
              b.type,
            )
              ? []
              : [
                  {
                    id: 'settings',
                    label: settings === b.id ? 'Скрыть настройки' : 'Настройки блока',
                  },
                ]),
            { id: 'up', label: 'Переместить выше', disabled: !i },
            { id: 'down', label: 'Переместить ниже', disabled: i === blocks.length - 1 },
            { id: 'copy', label: 'Дублировать блок' },
            { id: 'delete', label: 'Удалить блок', danger: true, separatorBefore: true },
          ]"
          @select="action($event, i)"
        >
          <HkIconButton
            size="sm"
            variant="ghost"
            :label="'Действия · ' + names[b.type]"
            draggable="true"
            @dragstart="source = i"
            @dragend="source = undefined"
            ><GripVertical
          /></HkIconButton>
        </HkDropdownMenu>
      </div>
      <div class="block-body">
        <span
          v-if="!['paragraph', 'heading', 'quote', 'divider'].includes(b.type)"
          class="block-label"
          ><component :is="icons[b.type]" :size="16" />{{
            b.type === 'callout' ? roles[b.kind] : names[b.type]
          }}{{
            (b.type === 'callout' || b.type === 'code') && b.title ? ' · ' + b.title : ''
          }}</span
        >
        <RichText
          v-if="'content' in b"
          :ref="
            (el) => {
              if (el) views.set(b.id, el as InstanceType<typeof RichText>)
              else views.delete(b.id)
            }
          "
          v-model="b.content"
          commands
          :class="{ 'hk-section': b.type === 'heading' }"
          :style="{ textAlign: 'align' in b ? b.align : undefined }"
          @menu="show(i, true)"
          @convert="(kind, n) => add(i, kind, true, n)"
          @next="add(i + 1, 'paragraph', false, undefined, $event)"
          @merge="merge(i)"
          @jump="(by) => blocks[i + by] && focus(blocks[i + by]!.id, by < 0 ? -1 : 0)"
        />
        <BlockFields :block="b" :settings="settings === b.id" />
      </div>
    </section>
    <div class="tools insert-tools">
      <HkButton v-if="!nested" size="sm" variant="ghost" @click="add(blocks.length, 'paragraph')"
        >＋ Текст</HkButton
      >
      <HkButton size="sm" variant="secondary" @click="show(blocks.length)">{{
        nested ? '＋ Добавить внутрь' : '＋ Добавить блок'
      }}</HkButton>
    </div>
    <HkDialog v-if="menu" :open="true" title="Добавить блок" @update:open="menu = undefined">
      <HkInput
        v-model="search"
        aria-label="Найти блок"
        @keydown.down.prevent="navigate(1)"
        @keydown.up.prevent="navigate(-1)"
        placeholder="Например, таблица или видео"
        @keydown.enter.prevent="options[0] && insert(options[0])"
      />
      <div
        ref="grid"
        class="insert-grid"
        @keydown.down.prevent="navigate(1)"
        @keydown.up.prevent="navigate(-1)"
        @keydown.right.prevent="navigate(1)"
        @keydown.left.prevent="navigate(-1)"
      >
        <HkButton
          v-for="kind in options"
          :key="kind"
          size="sm"
          variant="ghost"
          @click="insert(kind)"
          ><template #leading><component :is="icons[kind]" :size="17" /></template
          >{{ names[kind] }}</HkButton
        >
        <p v-if="!options.length">Блок не найден. Попробуйте другое название.</p>
      </div>
    </HkDialog>
  </div>
</template>
