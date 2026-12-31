<script setup lang="ts">
import { HkTextarea } from '@/shared/ui/textarea'
import { HkInput } from '@/shared/ui/input'
import { useBackLayer } from '@/shared/navigation'
import { Undo2, Redo2 } from 'lucide-vue-next'
import { HkIconButton } from '@/shared/ui/icon-button'
import { computed, ref, provide } from 'vue'
import { HkButton } from '@/shared/ui/button'
import { context, type Block, targets, kinds, upgrade } from '../model/document'
import { useDraft } from '../model/draft'
import type { S, FileInfo, ContentApi } from '../api/content'
import LessonArticle from './LessonArticle.vue'
import BlocksEditor from './BlocksEditor.vue'
const props = defineProps<{
  initial: S['DraftLesson']
  files: FileInfo[]
  api: ContentApi
  scope: string
  section: string
  readonly: boolean
}>()
const emit = defineEmits<{
  library: [Extract<Block, { fileVersionId: string }>]
  saved: [S['SectionOutline']]
}>()
const state = useDraft(props.api, props.initial, props.section, props.scope, (row) =>
  emit('saved', row),
)
const {
  draft,
  dirty,
  saving,
  error,
  warning,
  flush,
  conflict,
  remote,
  reconcile,
  refresh,
  restore,
  copies,
  past,
  future,
  step,
} = state
const preview = ref(false)
useBackLayer(
  () => preview.value,
  () => {
    preview.value = false
  },
)

const conversion = computed(() =>
  draft.value.document.schemaVersion === 1 ? upgrade(draft.value.document) : undefined,
)
const elements = computed(() => targets(draft.value.document))
const supported = computed(() => {
  const doc = draft.value.document
  if (doc.schemaVersion === 1) return true
  if (doc.schemaVersion !== 2) return false
  let ok = true
  JSON.stringify(doc, (k, v) => {
    if (k === 'type' && ![...kinds, 'text', 'footnote-ref'].includes(v)) ok = false
    return v
  })
  return ok
})
provide(context, {
  openLibrary: (target) => emit('library', target),
  get files() {
    return props.files
  },
  read: props.api.reader('course'),
  get targets() {
    return elements.value
  },
})
defineExpose({ flush, revision: state.revision, dirty })
</script>
<template>
  <div class="lesson-editor">
    <div v-if="!readonly && supported" class="tools lesson-actions">
      <HkButton size="sm" variant="secondary" @click="preview = !preview">{{
        preview ? 'К редактированию' : 'Предпросмотр'
      }}</HkButton>
      <HkIconButton
        v-if="!preview"
        label="Отменить"
        size="sm"
        :disabled="!past.length"
        @click="step(true)"
        ><Undo2
      /></HkIconButton>
      <HkIconButton
        v-if="!preview"
        label="Повторить"
        size="sm"
        :disabled="!future.length"
        @click="step(false)"
        ><Redo2
      /></HkIconButton>
      <HkButton size="sm" :loading="saving" :disabled="conflict || !dirty" @click="flush"
        >Сохранить</HkButton
      >
      <span role="status">{{
        saving ? 'Сохранение…' : error ? 'Не сохранено' : dirty ? 'Есть изменения' : 'Сохранено'
      }}</span>
    </div>
    <p v-if="warning">{{ warning }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <div v-if="conflict" class="lesson-box">
      <p>Ваша версия осталась в редакторе. Сравните её с текущей перед выбором.</p>
      <template v-if="remote"
        ><details>
          <summary>Версия на сервере · {{ remote.title }}</summary>
          <LessonArticle :document="remote.document" />
        </details>
        <div class="tools">
          <HkButton variant="ghost" size="sm" @click="reconcile(false)"
            >Загрузить с сервера и отменить мои правки</HkButton
          ><HkButton variant="ghost" size="sm" @click="reconcile(true)"
            >Заменить на сервере моей версией</HkButton
          >
        </div></template
      >
      <HkButton variant="ghost" size="sm" v-else @click="refresh">Загрузить для сравнения</HkButton>
    </div>
    <template v-if="!readonly && supported">
      <div v-for="entry in copies" :key="entry[0]" class="lesson-box">
        <details>
          <summary>
            Локальная копия · {{ new Date(entry[1].time).toLocaleString('ru') }} ·
            {{ entry[1].draft.title }}
          </summary>
          <LessonArticle :document="entry[1].draft.document" />
        </details>
        <div class="tools">
          <HkButton
            variant="ghost"
            size="sm"
            :disabled="dirty || conflict"
            @click="restore(entry, true)"
          >
            Восстановить копию</HkButton
          ><HkButton variant="ghost" size="sm" @click="restore(entry, false)"
            >Удалить копию</HkButton
          >
        </div>
      </div></template
    >
    <p v-if="!supported" role="alert">Урок содержит неподдерживаемые блоки. Изменения отключены.</p>
    <template v-if="preview || readonly || !supported"
      ><h1 class="hk-title">{{ draft.title }}</h1>
      <LessonArticle :document="draft.document"
    /></template>
    <template v-else>
      <HkInput
        v-model="draft.title"
        class="lesson-title"
        aria-label="Название урока"
        maxlength="255"
      />
      <BlocksEditor v-if="draft.document.schemaVersion === 2" v-model="draft.document.blocks" />
      <div v-else-if="draft.document.blocks.length">
        <p>Ранняя версия урока. Содержимое и идентификаторы сохраняются в исходном формате.</p>
        <HkButton v-if="conversion" variant="secondary" @click="draft.document = conversion"
          >Перейти к блочному редактированию</HkButton
        >
        <div v-for="b in draft.document.blocks" :key="b.id" class="lesson-box">
          <HkTextarea v-model="b.text" aria-label="Текст блока" /><HkInput
            v-if="b.type === 'embed'"
            v-model="b.url"
            aria-label="Адрес видео"
          />
        </div>
      </div>
    </template>
  </div>
</template>
