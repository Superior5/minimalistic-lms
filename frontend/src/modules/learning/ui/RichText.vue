<script setup lang="ts">
import { inject, onMounted, onBeforeUnmount, ref, watch, computed } from 'vue'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Link,
  Sigma,
  Palette,
  Asterisk,
} from 'lucide-vue-next'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkButton } from '@/shared/ui/button'
import { HkInput } from '@/shared/ui/input'
import { HkDialog } from '@/shared/ui/dialog'
import { EditorState, TextSelection } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { toggleMark, baseKeymap } from 'prosemirror-commands'
import { keymap } from 'prosemirror-keymap'
import { history, undo, redo } from 'prosemirror-history'
import 'prosemirror-view/style/prosemirror.css'
import { context, palette, safeUrl, uuid, type Inline, type Kind } from '../model/document'
import { schema, marks, encode, decode } from '../model/rich'
const content = defineModel<Inline[]>({ required: true })
const props = defineProps<{ commands?: boolean }>()
const emit = defineEmits<{
  menu: []
  convert: [Kind, number?]
  next: [Inline[]]
  merge: []
  jump: [number]
}>()
const lesson = inject(context)!
const host = ref<HTMLElement>(),
  active = ref(false),
  link = ref(''),
  latex = ref(''),
  panel = ref<keyof typeof panels | ''>('')
const notes = computed(() => lesson.targets.filter((t) => t.type === 'footnote'))
let view: EditorView
function style(name: string, value?: string) {
  const { from, to, empty } = view.state.selection
  const mark = schema.marks[name]!
  if (value === undefined) toggleMark(mark)(view.state, view.dispatch)
  else {
    let tr = view.state.tr
    if (empty) tr = value ? tr.addStoredMark(mark.create({ value })) : tr.removeStoredMark(mark)
    else {
      tr = tr.removeMark(from, to, mark)
      if (value) tr = tr.addMark(from, to, mark.create({ value }))
    }
    view.dispatch(tr)
  }
  panel.value = ''
  view.focus()
}
function token(part: Inline) {
  view.dispatch(view.state.tr.replaceSelectionWith(schema.node('token', { part }), false))
  panel.value = ''
  latex.value = ''
  view.focus()
}
function place(offset: number) {
  view.focus()
  view.dispatch(
    view.state.tr
      .setSelection(
        TextSelection.create(view.state.doc, offset < 0 ? view.state.doc.content.size : offset),
      )
      .scrollIntoView(),
  )
}
defineExpose({ place })
const icons = {
  bold: Bold,
  italic: Italic,
  underline: Underline,
  strike: Strikethrough,
  code: Code,
}
const panels = { link: 'Ссылка', math: 'Формула', color: 'Цвет и фон', note: 'Вставить сноску' }
function init() {
  return EditorState.create({
    doc: decode(content.value),
    plugins: [
      history(),
      keymap({
        'Mod-z': undo,
        'Mod-y': redo,
        'Mod-Shift-z': redo,
        'Mod-b': toggleMark(schema.marks.bold!),
        'Mod-i': toggleMark(schema.marks.italic!),
        'Mod-u': toggleMark(schema.marks.underline!),
      }),
      keymap(baseKeymap),
    ],
  })
}
onMounted(() => {
  view = new EditorView(host.value!, {
    state: init(),
    attributes: { role: 'textbox', 'aria-label': 'Текст блока', 'aria-multiline': 'true' },
    dispatchTransaction(tr) {
      view.updateState(view.state.apply(tr))
      if (tr.docChanged) content.value = encode(view.state.doc)
    },
    handlePaste(v, event) {
      const text = event.clipboardData?.getData('text/plain')
      if (!text) return true
      v.dispatch(v.state.tr.insertText(text))
      return true
    },
    handleKeyDown(v, e) {
      if (e.isComposing) return false
      if (e.key === 'Escape') {
        panel.value = ''
        active.value = false
        return false
      }
      const { from, to, empty } = v.state.selection
      if (e.key === 'Enter') {
        if (props.commands && !e.shiftKey) {
          const tail = encode(v.state.doc.cut(to))
          v.dispatch(v.state.tr.delete(from, v.state.doc.content.size))
          emit('next', tail)
        } else v.dispatch(v.state.tr.insertText('\n'))
        return true
      }
      if (props.commands && empty && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        if (!from && e.key === 'Backspace') {
          emit('merge')
          return true
        }
        if (!from && e.key === 'ArrowUp') {
          emit('jump', -1)
          return true
        }
        if (from === v.state.doc.content.size && e.key === 'ArrowDown') {
          emit('jump', 1)
          return true
        }
      }
      if (!props.commands || v.state.selection.from !== v.state.doc.content.size) return false
      const text = v.state.doc.textContent
      if (e.key === '/' && !v.state.doc.content.size) {
        emit('menu')
        return true
      }
      const shortcuts: Record<string, Kind> = {
        '-': 'list',
        '*': 'list',
        '>': 'quote',
        '[]': 'checklist',
        '---': 'divider',
        '```': 'code',
      }
      if (
        text.length === v.state.doc.content.size &&
        e.key === ' ' &&
        (/^#{1,6}$/.test(text) || shortcuts[text])
      ) {
        emit('convert', shortcuts[text] ?? 'heading', text.length)
        return true
      }
      return false
    },
  })
})
watch(content, (value) => {
  if (view && !view.state.doc.eq(decode(value))) view.updateState(init())
})
// Keep the next pointer target stationary until its click has been dispatched.
let pressed = false
function press() {
  pressed = true
}
function release() {
  pressed = false
  const parent = host.value?.parentElement
  if (parent && !parent.contains(document.activeElement)) active.value = false
}
function activate() {
  active.value = true
  window.addEventListener('pointerdown', press, true)
  window.addEventListener('click', release)
  window.addEventListener('pointercancel', release)
}
function blur(event: FocusEvent) {
  if (
    !(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null) &&
    !pressed
  )
    active.value = false
}
function detach() {
  window.removeEventListener('pointerdown', press, true)
  window.removeEventListener('click', release)
  window.removeEventListener('pointercancel', release)
  pressed = false
}
watch(active, (visible) => {
  if (!visible) detach()
})
onBeforeUnmount(() => {
  detach()
  view?.destroy()
})
</script>
<template>
  <div class="rich" @focusin="activate" @focusout="blur">
    <div ref="host" />
    <div
      v-if="active"
      class="tools rich-tools"
      @mousedown="($event.target as Element).closest('button') && $event.preventDefault()"
    >
      <HkIconButton
        v-for="(label, key) in marks"
        :key
        size="sm"
        :label
        :title="label"
        @click="style(key)"
        ><component :is="icons[key]"
      /></HkIconButton>
      <HkIconButton size="sm" label="Цвет и фон" title="Цвет и фон" @click="panel = 'color'"
        ><Palette
      /></HkIconButton>
      <HkIconButton size="sm" label="Ссылка" title="Ссылка" @click="panel = 'link'"
        ><Link
      /></HkIconButton>
      <HkIconButton size="sm" label="Формула" title="Формула" @click="panel = 'math'"
        ><Sigma
      /></HkIconButton>
      <HkIconButton v-if="notes.length" size="sm" label="Вставить сноску" @click="panel = 'note'"
        ><Asterisk
      /></HkIconButton>
    </div>
    <HkDialog v-if="panel" :open="true" :title="panels[panel]" @update:open="panel = ''">
      <template v-if="panel === 'color'">
        <div v-for="key in ['color', 'background']" :key>
          <p class="hk-label">{{ key === 'color' ? 'Цвет текста' : 'Фон текста' }}</p>
          <div class="learning tools">
            <HkButton
              v-for="(name, color) in palette"
              :key="color"
              size="sm"
              variant="ghost"
              @click="style(key, color)"
              ><span :data-color="color">●</span> {{ name }}</HkButton
            >
            <HkButton size="sm" variant="secondary" @click="style(key, '')">Сбросить</HkButton>
          </div>
        </div>
      </template>
      <template v-if="panel === 'note'"
        ><HkButton
          v-for="t in notes"
          :key="t.id"
          variant="ghost"
          @click="token({ type: 'footnote-ref', footnoteId: t.id, id: uuid() })"
          >{{ t.label }}</HkButton
        ></template
      >
      <template v-if="panel === 'link'">
        <HkInput
          v-model="link"
          aria-label="Адрес ссылки"
          placeholder="https://"
          @keydown.enter="safeUrl(link) && style('href', link)"
        />
        <div class="flex flex-wrap gap-2">
          <HkButton :disabled="!safeUrl(link)" @click="style('href', link)">Применить</HkButton
          ><HkButton variant="ghost" @click="style('href', '')">Убрать ссылку</HkButton>
        </div>
        <p class="hk-label">Внутри урока</p>
        <div class="grid">
          <HkButton
            v-for="t in lesson.targets"
            :key="t.id"
            variant="ghost"
            @click="style('href', '#' + t.id)"
            >{{ t.label }}</HkButton
          >
        </div>
      </template>
      <template v-if="panel === 'math'">
        <HkInput v-model="latex" aria-label="Формула LaTeX" placeholder="LaTeX" />
        <HkButton :disabled="!latex" @click="token({ type: 'formula', id: uuid(), latex })"
          >Вставить</HkButton
        >
      </template>
    </HkDialog>
  </div>
</template>
