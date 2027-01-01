<script setup lang="ts">
import { HkTextarea } from '@/shared/ui/textarea'
import { HkInput } from '@/shared/ui/input'
import { computed, defineAsyncComponent, ref, watch, onScopeDispose } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  Ellipsis,
  LockKeyhole,
  ListTree,
  Library,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Pencil,
} from 'lucide-vue-next'
import { HkButton } from '@/shared/ui/button'
import { HkIconButton } from '@/shared/ui/icon-button'
import { useMotionAllowed } from '@/shared/motion'
import { type Block } from '../model/document'
import { returnTo, useBackLayer } from '@/shared/navigation'
import { HkSelect } from '@/shared/ui/select'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkFormField } from '@/shared/ui/form-field'
import { HkDialog } from '@/shared/ui/dialog'
import { HkSkeleton } from '@/shared/ui/skeleton'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { problem, useContent, type S } from '../api/content'
import StudentReader from './StudentReader.vue'
import LibraryPanel from './LibraryPanel.vue'
import './learning.css'
const LessonEditor = defineAsyncComponent(() => import('./LessonEditor.vue'))
const props = defineProps<{
  id: string
  account: string
  mode: 'admin' | 'teacher' | 'student'
  teacher: boolean
  loadCourse: () => Promise<{
    title: string
    archived: boolean
    offerings: { id: string; label: string }[]
  }>
}>()
const student = props.mode === 'student',
  scope = [props.account, props.mode, props.id].join('/')
const api = useContent(student ? '' : props.id, student ? props.id : '')
const route = useRoute(),
  router = useRouter(),
  cache = useQueryClient()
const key = ['learning', scope]
const options = { retry: false, gcTime: 0, refetchOnWindowFocus: student }
const course = useQuery({
  ...options,
  queryKey: [...key, 'course'],
  queryFn: props.loadCourse,
  enabled: !student,
})
const locked = computed(() => student || course.data.value?.archived !== false)
const offeringOptions = computed(
  () => course.data.value?.offerings.map((o) => ({ value: o.id, label: o.label })) ?? [],
)
const motion = useMotionAllowed()
const compact = window.matchMedia('(max-width: 63.99rem)')
const offering = ref(''),
  expanded = ref(!route.query.lesson || !compact.matches)
const outline = useQuery({
  ...options,
  queryKey: [...key, 'outline'],
  queryFn: async () => (student ? (await api.outline()).sections : api.sections()),
})
const sections = computed(() => outline.data.value ?? [])
const section = computed(() =>
  !route.query.section && !route.query.lesson
    ? sections.value[0]
    : sections.value.find((s) => s.id === route.query.section),
)
const lesson = computed(() => section.value?.lessons.find((l) => l.id === route.query.lesson))
const canOpen = computed(
  () => !!lesson.value && (!('locked' in lesson.value) || !lesson.value.locked),
)
const library = useQuery({
  ...options,
  queryKey: [...key, 'files'],
  enabled: !student,
  queryFn: async () => {
    const data = await api.library(1)
    for (let i = 2; i <= data.totalPages; i++) data.items.push(...(await api.library(i)).items)
    return data.items
  },
})
const bodyKey = computed(() => [
  ...key,
  'body',
  section.value?.id,
  lesson.value?.id,
  student && section.value && 'publicationId' in section.value
    ? section.value.publicationId
    : 'draft',
])
const body = useQuery<S['DraftLesson'] | S['StudentLesson']>({
  ...options,
  queryKey: bodyKey,
  enabled: canOpen,
  queryFn: () =>
    student ? api.read(lesson.value!.id) : api.draft(section.value!.id, lesson.value!.id),
})
const current = computed(() => body.data.value)
const files = computed(() => [
  ...new Map(
    [...(library.data.value ?? []), ...(current.value?.files ?? [])].map((f) => [f.id, f]),
  ).values(),
])
const editor = ref<InstanceType<typeof LessonEditor>>()
const busy = ref(false),
  message = ref(''),
  error = ref(''),
  showLibrary = ref(false)
const fileTarget = ref<Extract<Block, { fileVersionId: string }>>()
function browse(target?: Extract<Block, { fileVersionId: string }>) {
  fileTarget.value = target
  showLibrary.value = true
}
function pick(id: string) {
  if (fileTarget.value) fileTarget.value.fileVersionId = id
  showLibrary.value = false
}
watch(showLibrary, (visible) => {
  if (!visible) fileTarget.value = undefined
})
const openedOutline = ref(false)
function adaptOutline() {
  if (route.query.lesson && !openedOutline.value) expanded.value = !compact.matches
}
compact.addEventListener('change', adaptOutline)
onScopeDispose(() => compact.removeEventListener('change', adaptOutline))
watch(
  () => route.query.lesson,
  (id) => {
    if (compact.matches) expanded.value = !id
  },
)
function toggleOutline() {
  expanded.value = !expanded.value
  openedOutline.value = expanded.value
}
useBackLayer(
  () => openedOutline.value,
  () => {
    expanded.value = false
    openedOutline.value = false
  },
)
const modal = ref<'section' | 'edit' | 'append' | 'remove' | 'publish'>()
const title = ref(''),
  description = ref(''),
  target = ref(''),
  name = ref('')
const titles = {
  section: 'Новый раздел',
  edit: 'Изменить раздел',
  append: 'Новый урок',
  remove: 'Удалить урок из черновика?',
  publish: 'Опубликовать раздел?',
}
const pending = computed(() => outline.isPending.value || (!student && course.isPending.value))
const failure = computed(() => outline.error.value || course.error.value)
function select(sectionId?: string, lesson?: string) {
  if (!route.query.section && !route.query.lesson && !lesson && sectionId === section.value?.id)
    return
  openedOutline.value = false
  if (lesson && compact.matches) expanded.value = false
  return router.push({ query: { ...route.query, section: sectionId, lesson }, hash: '' })
}
function back() {
  const { query } = route
  return returnTo(router, {
    ...query,
    materials: undefined,
    section: undefined,
    lesson: undefined,
    enrollment: undefined,
  })
}
async function leave() {
  if (busy.value) return false
  if (editor.value?.dirty) return editor.value.flush()
  return true
}
onBeforeRouteLeave((to) =>
  !to.meta.requiresAuth || to.name === 'change-password' ? true : leave(),
)
onBeforeRouteUpdate((to, from) =>
  ['course', 'enrollment', 'section', 'lesson', 'materials'].every(
    (k) => to.query[k] === from.query[k],
  )
    ? true
    : leave(),
)
watch([() => route.query.section, () => route.query.lesson], () => {
  error.value = ''
  message.value = ''
  modal.value = undefined
})
function update(row: S['SectionOutline']) {
  cache.setQueryData([...key, 'outline'], (before: S['SectionOutline'][] = []) =>
    before.some((s) => s.id === row.id)
      ? before.map((s) => (s.id === row.id ? row : s))
      : [...before, row],
  )
  if (row.id === section.value?.id) editor.value?.revision(row.revisionId)
}
function open(action: NonNullable<typeof modal.value>, id = '', label = '') {
  const editing = action === 'edit' ? sections.value.find((s) => s.id === id) : undefined
  title.value = editing?.title ?? ''
  description.value = editing?.description ?? ''
  target.value = id
  name.value = label
  error.value = ''
  modal.value = action
}
async function perform(order?: string[]) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  message.value = ''
  const action = order ? 'order' : modal.value
  let destination: string[] | undefined
  try {
    if (editor.value && !(await editor.value.flush())) {
      modal.value = undefined
      return
    }
    const s =
      (action === 'append' || action === 'edit') && target.value
        ? sections.value.find((row) => row.id === target.value)
        : section.value
    if (action === 'section') {
      const result = await api.create({
        title: title.value.trim(),
        description: description.value.trim() || undefined,
      })
      update(result)
      destination = [result.id]
    } else if (s) {
      const expectedRevisionId = s.revisionId
      if (action === 'publish') {
        const latest = (await api.sections()).find((row) => row.id === s.id)
        if (!latest || latest.revisionId !== expectedRevisionId) {
          error.value =
            'Раздел изменился. Откройте его заново и проверьте содержимое перед публикацией.'
          return
        }
        const previous = (await api.history(s.id)).find((p) => p.offeringId === offering.value)
        if (previous && previous.releases !== null) {
          error.value =
            'У потока есть особые условия открытия. Быстрая публикация их изменит и поэтому недоступна.'
          return
        }
        await api.publish(s.id, { offeringIds: [offering.value], revisionId: expectedRevisionId })
        message.value = 'Раздел опубликован'
      } else if (action === 'append') {
        const row = await api.append(s.id, title.value.trim())
        update(row)
        destination = [s.id, row.lessons.at(-1)!.id]
      } else if (action === 'remove') {
        update(await api.remove(s.id, target.value, expectedRevisionId))
        if (lesson.value?.id === target.value || route.query.lesson === target.value)
          destination = [s.id]
      } else
        update(
          await api.edit(
            s.id,
            order
              ? { expectedRevisionId, lessonOrder: order }
              : {
                  expectedRevisionId,
                  title: title.value.trim(),
                  description: description.value.trim() || null,
                },
          ),
        )
    }
    modal.value = undefined
  } catch (e) {
    error.value = problem(e)
  } finally {
    busy.value = false
  }
  if (destination) await select(destination[0], destination[1])
}
function move(i: number, by: number) {
  const order = section.value!.lessons.map((l) => l.id)
  order.splice(i + by, 0, order.splice(i, 1)[0]!)
  void perform(order)
}
function lessonAction(action: string, index: number, id: string, label: string) {
  if (action === 'remove') open('remove', id, label)
  else move(index, action === 'up' ? -1 : 1)
}
function retry() {
  void outline.refetch()
  if (!student) void course.refetch()
}
</script>
<template>
  <div class="learning">
    <header class="tools lesson-header">
      <HkButton variant="ghost" size="sm" @click="back">← К курсу</HkButton>
      <HkButton
        variant="secondary"
        size="sm"
        aria-controls="course-outline"
        :aria-expanded="expanded"
        @click="toggleOutline"
        ><template #leading><ListTree :size="16" /></template>Оглавление</HkButton
      >
      <strong>{{ course.data.value?.title || 'Материалы курса' }}</strong>
      <HkButton variant="secondary" size="sm" @click="browse()"
        ><template #leading><Library :size="16" /></template>Библиотека</HkButton
      >
      <HkButton
        v-if="section && !locked"
        size="sm"
        :disabled="busy || !section.lessons.length || body.isFetching.value || !!body.error.value"
        @click="open('publish')"
        >Опубликовать раздел</HkButton
      >
    </header>
    <HkLoadingRegion :pending>
      <template #loading
        ><HikmaLoader label="Загрузка материалов" /><HkSkeleton :lines="6"
      /></template>
      <div v-if="failure" role="alert">
        {{ problem(failure) }}
        <HkButton variant="ghost" size="sm" @click="retry">Повторить</HkButton>
      </div>
      <template v-else>
        <p v-if="course.data.value?.archived">Архив курса · только чтение</p>
        <p v-if="message" role="status">{{ message }}</p>
        <p v-if="error && !modal" role="alert">
          {{ error }}
          <HkButton variant="ghost" size="sm" @click="retry">Обновить оглавление</HkButton>
        </p>
        <p v-if="library.error.value" role="alert">
          Библиотека курса недоступна.
          <HkButton variant="ghost" size="sm" @click="library.refetch()">Повторить</HkButton>
        </p>
        <HkDialog v-model:open="showLibrary" title="Библиотека">
          <LibraryPanel
            v-if="showLibrary"
            v-model:offering="offering"
            :offerings="offeringOptions"
            :target="fileTarget?.type"
            @pick="pick"
            :api
            :scope
            :student
            :teacher="!student && teacher"
            :readonly="locked"
            :course-files="library.data.value ?? []"
            :refresh="library.refetch"
          />
        </HkDialog>
        <div class="lesson-layout" :class="{ expanded }" :data-motion="motion">
          <div id="course-outline" class="outline-clip" :inert="!expanded">
            <nav class="lesson-nav" aria-label="Разделы курса">
              <h2 class="hk-section">Содержание</h2>
              <p v-if="!sections.length">
                {{ student ? 'Опубликованных уроков пока нет.' : 'Создайте первый раздел курса.' }}
              </p>
              <div v-for="s in sections" :key="s.id" class="outline-section">
                <div class="section-row">
                  <HkButton
                    variant="ghost"
                    size="sm"
                    :aria-current="!lesson && s.id === section?.id ? 'true' : undefined"
                    @click="select(s.id)"
                  >
                    <strong>{{ s.title }}</strong>
                  </HkButton>
                  <HkIconButton
                    v-if="!locked"
                    class="quick-lesson"
                    size="sm"
                    :label="'Изменить раздел «' + s.title + '»'"
                    title="Изменить раздел"
                    :disabled="busy"
                    @click="open('edit', s.id)"
                    ><Pencil
                  /></HkIconButton>
                  <HkIconButton
                    v-if="!locked"
                    class="quick-lesson"
                    size="sm"
                    :label="'Добавить урок в раздел «' + s.title + '»'"
                    title="Добавить урок"
                    :disabled="busy"
                    @click="open('append', s.id, s.title)"
                    ><Plus
                  /></HkIconButton>
                </div>
                <div class="lesson-link" v-for="(l, i) in s.lessons" :key="l.id">
                  <HkButton
                    variant="ghost"
                    size="sm"
                    :disabled="'locked' in l && !!l.locked"
                    :aria-current="lesson?.id === l.id ? 'page' : undefined"
                    @click="select(s.id, l.id)"
                  >
                    <LockKeyhole v-if="'locked' in l && l.locked" :size="15" />{{ l.title }}
                  </HkButton>
                  <HkDropdownMenu
                    v-if="!locked && section?.id === s.id"
                    :items="[
                      { id: 'up', label: 'Выше', icon: ArrowUp, disabled: !i },
                      {
                        id: 'down',
                        label: 'Ниже',
                        icon: ArrowDown,
                        disabled: i === s.lessons.length - 1,
                      },
                      {
                        id: 'remove',
                        label: 'Удалить урок',
                        icon: Trash2,
                        danger: true,
                        separatorBefore: true,
                      },
                    ]"
                    @select="lessonAction($event, i, l.id, l.title)"
                  >
                    <HkIconButton :label="'Действия · ' + l.title" size="sm" :disabled="busy"
                      ><Ellipsis
                    /></HkIconButton>
                  </HkDropdownMenu>
                </div>
              </div>
              <HkButton
                v-if="!locked && sections.length"
                variant="secondary"
                size="sm"
                @click="open('section')"
                >＋ Раздел</HkButton
              >
            </nav>
          </div>
          <div class="lesson-sheet">
            <template v-if="!canOpen"
              ><h1 class="hk-title">{{ section?.title || 'Материалы курса' }}</h1>
              <p>{{ section?.description }}</p>
              <p v-if="route.query.lesson || (route.query.section && !section)">
                Материал недоступен.
              </p>
              <p v-else>
                {{
                  sections.length ? 'Выберите урок в оглавлении.' : 'Здесь появятся уроки курса.'
                }}
              </p>
              <HkButton v-if="!locked && !sections.length" @click="open('section')"
                >Создать раздел</HkButton
              >
              <HkButton v-if="section && !locked" @click="open('append')"
                >Добавить урок</HkButton
              ></template
            >
            <template v-else>
              <p class="hk-caption text-editorial">{{ section?.title }}</p>
              <HkLoadingRegion
                :pending="body.isPending.value || (student && body.isFetching.value)"
              >
                <template #loading
                  ><HikmaLoader label="Загрузка урока" /><HkSkeleton :lines="5"
                /></template>
                <div v-if="body.error.value" role="alert">
                  {{ problem(body.error.value) }}
                  <HkButton variant="ghost" size="sm" @click="body.refetch()">Повторить</HkButton>
                </div>
                <StudentReader
                  v-else-if="current && 'publicationId' in current"
                  :key="current.publicationId + current.id"
                  :lesson="current"
                  :api
                />
                <fieldset
                  :inert="busy"
                  v-else-if="current && section && !student"
                  class="min-w-0"
                  :disabled="busy"
                >
                  <LessonEditor
                    :key="current.id"
                    ref="editor"
                    :initial="current"
                    :section="section.id"
                    :api
                    :scope
                    :files
                    :readonly="locked"
                    @library="browse"
                    @saved="update"
                  />
                </fieldset>
              </HkLoadingRegion>
            </template>
          </div>
        </div> </template
    ></HkLoadingRegion>
    <HkDialog
      :open="!!modal"
      :title="modal ? titles[modal] : ''"
      @update:open="!$event && !busy && (modal = undefined)"
    >
      <div class="learning">
        <template v-if="modal === 'publish'">
          <HkFormField label="Поток"
            ><HkSelect
              v-model="offering"
              :disabled="busy"
              :options="offeringOptions"
              placeholder="Выберите поток"
          /></HkFormField>
          <p v-if="!offeringOptions.length">Для публикации нужен активный поток курса.</p>
          <p v-if="offering">
            Все уроки раздела «{{ section?.title }}» откроются сразу в потоке «{{
              course.data.value?.offerings.find((o) => o.id === offering)?.label
            }}». Сохранённая версия заменит предыдущую публикацию.
          </p></template
        >
        <p v-else-if="modal === 'remove'">«{{ name }}» останется в предыдущих публикациях.</p>
        <div v-else class="grid gap-4">
          <p v-if="modal === 'append'" class="hk-caption text-muted-ink">
            Раздел «{{ name || section?.title }}»
          </p>
          <HkFormField label="Название"
            ><HkInput
              v-model="title"
              maxlength="255"
              :disabled="busy"
              @keydown.enter.prevent="title.trim() && perform()"
          /></HkFormField>
          <HkFormField v-if="modal !== 'append'" label="Описание"
            ><HkTextarea v-model="description" maxlength="5000" :disabled="busy"
          /></HkFormField>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
      </div>
      <template #actions
        ><HkButton variant="ghost" :disabled="busy" @click="modal = undefined">Отмена</HkButton>
        <HkButton
          :variant="modal === 'remove' ? 'danger' : 'primary'"
          :loading="busy"
          :disabled="
            modal === 'publish'
              ? !offeringOptions.some((o) => o.value === offering)
              : modal !== 'remove' && !title.trim()
          "
          @click="perform()"
          >{{
            modal === 'publish'
              ? 'Опубликовать'
              : modal === 'remove'
                ? 'Удалить'
                : modal === 'edit'
                  ? 'Сохранить'
                  : 'Создать'
          }}</HkButton
        ></template
      >
    </HkDialog>
  </div>
</template>
