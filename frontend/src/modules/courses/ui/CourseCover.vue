<script setup lang="ts">
import { computed, useId } from 'vue'
import { artworkSvg } from '@/shared/artwork'
import { courseArtworkName, courseColorValue } from '../model/courseArtwork'

const props = withDefaults(
  defineProps<{
    coverId?: string | null
    color?: string | null
    title: string
    compact?: boolean
  }>(),
  { coverId: null, color: null, compact: false },
)

const uid = useId()
const svg = computed(() => artworkSvg(courseArtworkName(props.coverId), uid))
const accent = computed(() => courseColorValue(props.color))
</script>

<template>
  <div
    class="course-cover border-line bg-subtle relative overflow-hidden rounded-control border"
    :class="{ compact }"
    role="img"
    :aria-label="'Обложка курса «' + title + '»'"
  >
    <div class="art" aria-hidden="true" v-html="svg"></div>
    <span class="accent" :style="{ backgroundColor: accent }" aria-hidden="true"></span>
  </div>
</template>

<style scoped>
.course-cover {
  aspect-ratio: 8 / 5;
}
.course-cover.compact {
  max-width: 11rem;
}
.art {
  position: absolute;
  inset: 0;
}
.art :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.art :deep(svg *) {
  animation: none !important;
}
.accent {
  position: absolute;
  inset: auto 0 0 0;
  height: 0.35rem;
}
</style>
