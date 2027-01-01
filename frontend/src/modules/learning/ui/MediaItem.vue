<script setup lang="ts">
import { HkButton } from '@/shared/ui/button'
import { ref, watch } from 'vue'
import { playback } from '../model/media'
import { problem, type FileInfo, type ReadFile } from '../api/content'
const props = defineProps<{
  file: FileInfo
  read: ReadFile
  kind: string
  alt?: string
  height?: number
  preview?: boolean
}>()
const url = ref(''),
  error = ref(''),
  busy = ref(false)
watch(
  () => [props.file.id, props.kind, props.read],
  async (_, __, cleanup) => {
    const controller = new AbortController()
    let local = ''
    cleanup(() => {
      controller.abort()
      if (local) URL.revokeObjectURL(local)
    })
    url.value = ''
    error.value = ''
    if (props.kind === 'file') return
    try {
      if (props.kind === 'audio' || props.kind === 'video') {
        try {
          const source = await playback(props.file.id, props.read, controller.signal)
          if (!controller.signal.aborted) url.value = source
          return
        } catch {
          if (props.file.bytes > 32 * 1024 * 1024) throw Error()
        }
      }
      const blob = await (await props.read(props.file.id)).blob()
      if (!controller.signal.aborted) url.value = local = URL.createObjectURL(blob)
    } catch {
      if (!controller.signal.aborted) error.value = 'Просмотр недоступен.'
    }
  },
  { immediate: true },
)
async function download() {
  busy.value = true
  try {
    const blob = await (await props.read(props.file.id, undefined, true)).blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = props.file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  } catch (e) {
    error.value = problem(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="media-item">
    <template v-if="url">
      <img
        v-if="kind === 'image'"
        :src="url"
        :alt="alt ?? file.name"
        @error="error = 'Не удалось открыть изображение.'"
        :height="height"
        :style="{ maxHeight: height ? height + 'px' : undefined, objectFit: 'contain' }"
      />
      <iframe v-else-if="kind === 'pdf'" :src="url" :title="file.name" class="w-full h-[65vh]" />
      <component
        :is="kind"
        v-else
        :src="url"
        :height="height"
        playsinline
        controls
        preload="metadata"
        @error="error = 'Не удалось воспроизвести файл.'"
      />
    </template>
    <HkButton v-if="!preview" variant="ghost" size="sm" :disabled="busy" @click="download">
      {{ busy ? 'Загрузка…' : 'Скачать' }} · {{ file.name }}
    </HkButton>
    <span v-if="preview && !url && !error" role="status" class="hk-caption text-muted-ink"
      >Загрузка превью…</span
    >
    <span v-if="error" role="alert">{{ error }}</span>
  </div>
</template>
