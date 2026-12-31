<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkSelect } from '@/shared/ui/select'
import { HkInput } from '@/shared/ui/input'
import { useBackLayer } from '@/shared/navigation'
import { HkDialog } from '@/shared/ui/dialog'
import { problem, type ContentApi, type FileInfo } from '../api/content'
import { accepts, type Kind, names } from '../model/document'
import MediaItem from './MediaItem.vue'
const props = defineProps<{
  api: ContentApi
  target?: Kind | undefined
  scope: string
  student: boolean
  teacher: boolean
  readonly: boolean
  courseFiles: FileInfo[]
  offerings: { value: string; label: string }[]
  refresh: () => Promise<unknown>
}>()
const emit = defineEmits<{ pick: [string] }>()
const offering = defineModel<string>('offering', { required: true })
const picker = ref<HTMLInputElement>(),
  search = ref('')
const personal = ref(false),
  page = ref(1),
  busy = ref(false),
  error = ref(''),
  info = ref(''),
  opened = ref(''),
  replacement = ref<FileInfo>(),
  share = ref<FileInfo>()
useBackLayer(
  () => personal.value,
  () => {
    tab(false)
  },
)
useBackLayer(
  () => !!opened.value,
  () => {
    opened.value = ''
  },
)
function tab(mine: boolean) {
  opened.value = ''
  personal.value = mine
  replacement.value = undefined
  search.value = ''
  info.value = ''
  error.value = ''
}
const mine = useQuery({
  queryKey: computed(() => ['learning', props.scope, 'mine', page.value]),
  queryFn: () => props.api.personal(page.value),
  enabled: computed(() => props.teacher && personal.value),
  gcTime: 0,
})
const resources = useQuery({
  queryKey: computed(() => ['learning', props.scope, 'resources', offering.value]),
  queryFn: () => (props.student ? props.api.studentFiles() : props.api.published(offering.value)),
  enabled: computed(() => props.student || !!offering.value),
  gcTime: 0,
})
const rows = computed(() =>
  props.student && resources.isError.value
    ? []
    : props.student
      ? (resources.data.value ?? [])
      : personal.value
        ? (mine.data.value?.items ?? [])
        : props.courseFiles,
)
const filtered = computed(() =>
  rows.value.filter((f) => f.name.toLowerCase().includes(search.value.trim().toLowerCase())),
)
const read = computed(() =>
  props.api.reader(props.student ? 'student' : personal.value ? 'personal' : 'course'),
)
const linked = (id: string) => props.courseFiles.some((f) => f.id === id)
const visible = (id: string) => resources.data.value?.some((f) => f.id === id)
const kind = (f: FileInfo) =>
  f.mediaType === 'application/pdf'
    ? 'pdf'
    : ['IMAGE', 'VIDEO', 'AUDIO'].includes(f.category)
      ? f.category.toLowerCase()
      : 'file'
async function run(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  info.value = ''
  try {
    await action()
  } catch (e) {
    error.value = problem(e)
  } finally {
    busy.value = false
  }
}
function replaceFile(file: FileInfo) {
  replacement.value = file
  picker.value?.click()
}
function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  void run(async () => {
    const uploaded = await props.api.upload(file, replacement.value?.fileId)
    replacement.value = undefined
    page.value = 1
    info.value = uploaded.name + ' · версия ' + uploaded.version + ' в личной библиотеке'
    await mine.refetch()
  })
}
async function toggle(file: FileInfo) {
  const show = !visible(file.id)
  await props.api.share(offering.value, file.id, show)
  share.value = undefined
  await resources.refetch()
  info.value = show
    ? 'Файл доступен отдельно в потоке'
    : 'Файл снят с публикации в библиотеке потока'
}
</script>
<template>
  <div class="learning library">
    <p v-if="target">Выберите версию для блока «{{ names[target] }}».</p>
    <div v-if="teacher" class="tools">
      <HkButton
        variant="ghost"
        size="sm"
        :aria-pressed="!personal"
        @click="tab(false)"
        :disabled="busy"
        >Библиотека курса</HkButton
      ><HkButton
        variant="ghost"
        size="sm"
        :aria-pressed="personal"
        @click="tab(true)"
        :disabled="busy"
        >Мои файлы</HkButton
      >
    </div>
    <template v-if="personal">
      <input ref="picker" hidden type="file" :disabled="busy" @change="upload" />
      <HkButton size="sm" :loading="busy" @click="picker?.click()">{{
        replacement ? 'Новая версия · ' + replacement.name : 'Загрузить файл'
      }}</HkButton>
      <HkButton variant="ghost" size="sm" v-if="replacement" @click="replacement = undefined"
        >Отмена</HkButton
      >
      <p class="hk-caption">Добавьте нужную версию в курс, чтобы вставить её в урок.</p>
      <div v-if="(mine.data.value?.totalPages ?? 0) > 1" class="tools">
        <HkButton variant="ghost" size="sm" :disabled="page === 1" @click="page--">Назад</HkButton
        >{{ page
        }}<HkButton
          variant="ghost"
          size="sm"
          :disabled="page === mine.data.value?.totalPages"
          @click="page++"
          >Далее</HkButton
        >
      </div>
    </template>
    <HkFormField
      v-else-if="!target && !student && !readonly && offerings.length"
      label="Поток"
      hint="Выберите поток для отдельной публикации файлов."
      ><HkSelect v-model="offering" :options="offerings" :disabled="busy"
    /></HkFormField>
    <HkInput
      v-if="rows.length"
      type="search"
      v-model="search"
      aria-label="Найти файл"
      :placeholder="personal ? 'Поиск на странице' : 'Найти файл'"
    />
    <p v-if="rows.length && !filtered.length">Файлы не найдены.</p>
    <p v-if="error || mine.isError.value || resources.isError.value" role="alert">
      {{ error || problem(mine.error.value ?? resources.error.value) }}
    </p>
    <p role="status">{{ busy ? 'Выполняется…' : info }}</p>
    <p v-if="!rows.length">
      {{
        mine.isFetching.value || resources.isFetching.value
          ? 'Загрузка…'
          : 'В библиотеке пока нет файлов.'
      }}
    </p>
    <div v-for="file in filtered" :key="file.id" class="lesson-box">
      <div class="tools">
        <strong>{{ file.name }}</strong> v{{ file.version }} ·
        {{ (file.bytes / 1024 / 1024).toLocaleString('ru', { maximumFractionDigits: 2 }) }} МиБ
        <HkButton
          variant="ghost"
          size="sm"
          v-if="kind(file) !== 'file'"
          @click="opened = opened === file.id ? '' : file.id"
        >
          {{ opened === file.id ? 'Скрыть' : 'Открыть' }}
        </HkButton>
        <HkButton
          v-if="target && accepts(target, file) && (!personal || linked(file.id))"
          size="sm"
          :disabled="busy"
          @click="emit('pick', file.id)"
          >Вставить в урок</HkButton
        >
        <template v-if="personal"
          ><HkButton variant="ghost" size="sm" :disabled="busy" @click="replaceFile(file)"
            >Новая версия</HkButton
          >
          <HkButton
            variant="ghost"
            size="sm"
            :disabled="busy || readonly || linked(file.id)"
            @click="
              run(async () => {
                await api.link(file.id)
                await refresh()
              })
            "
          >
            {{ linked(file.id) ? 'В курсе' : 'Добавить в курс' }}
          </HkButton></template
        >
        <HkButton
          variant="ghost"
          size="sm"
          v-else-if="!target && offering && !student && !readonly"
          :disabled="busy || !resources.isSuccess.value || resources.isFetching.value"
          @click="share = file"
        >
          {{ visible(file.id) ? 'Снять с публикации' : 'Открыть потоку отдельно' }}
        </HkButton>
      </div>
      <MediaItem :file :read :kind="opened === file.id ? kind(file) : 'file'" />
    </div>
    <HkDialog
      :open="!!share"
      title="Библиотека потока"
      @update:open="!$event && (share = undefined)"
    >
      <p>{{ share?.name }}</p>
      <p>
        {{
          share && visible(share.id)
            ? 'Файл останется в уроках, где он используется.'
            : 'Файл будет доступен независимо от блокировки уроков.'
        }}
      </p>
      <p v-if="error" role="alert">{{ error }}</p>
      <template #actions
        ><HkButton variant="ghost" @click="share = undefined">Отмена</HkButton
        ><HkButton :loading="busy" @click="share && run(() => toggle(share!))"
          >Подтвердить</HkButton
        ></template
      >
    </HkDialog>
  </div>
</template>
