<script setup lang="ts">
import { useId } from 'vue'
import { RouterLink } from 'vue-router'
import HikmaBackdrop from '@/shared/brand/HikmaBackdrop.vue'
import HikmaLogo from '@/shared/brand/HikmaLogo.vue'
import { HkNote } from '@/shared/ui/note'

defineProps<{
  title: string
  description?: string
  note?: string
  noteTitle?: string
  animated?: boolean
  quiet?: boolean
  layered?: boolean
}>()
const titleId = useId()
</script>

<template>
  <div class="bg-page text-ink relative flex min-h-screen flex-col overflow-hidden">
    <HikmaBackdrop :animated="animated" :quiet="quiet" :layered="layered" />
    <header class="border-line relative z-10 border-b">
      <div
        class="mx-auto flex h-16 max-w-(--hk-content-max) items-center justify-between gap-4 px-(--hk-gutter)"
      >
        <RouterLink to="/" class="hk-trigger inline-flex rounded-control py-2">
          <HikmaLogo horizontal label="" class="hk-hover h-auto w-28 sm:w-32" />
          <span class="sr-only">Хикма — на главную</span>
        </RouterLink>
        <div v-if="$slots['header-actions']" class="flex items-center">
          <slot name="header-actions" />
        </div>
      </div>
    </header>

    <main
      class="relative z-10 mx-auto grid w-full max-w-(--hk-content-max) flex-1 content-start gap-8 px-(--hk-gutter) py-8 sm:py-10 lg:grid-cols-12 lg:content-center lg:items-center lg:gap-12 lg:py-14"
    >
      <section class="flex flex-col lg:col-span-6 xl:col-span-7">
        <p class="hk-label text-editorial">Хикма LMS</p>
        <h1 :id="titleId" class="hk-display text-heading mt-3 max-w-[13ch]">{{ title }}</h1>
        <p v-if="description" class="hk-reading text-muted-ink mt-4 max-w-(--hk-reading-max)">
          {{ description }}
        </p>
        <HkNote v-if="note" class="mt-6 max-w-(--hk-reading-max)" :title="noteTitle">
          {{ note }}
        </HkNote>
      </section>

      <section
        class="flex w-full max-w-[30rem] flex-col justify-self-start lg:col-span-6 lg:justify-self-end xl:col-span-5"
        :aria-labelledby="titleId"
      >
        <div class="bg-surface border-line rounded-panel border p-5 sm:p-7 lg:p-8">
          <slot />
        </div>
      </section>
    </main>
  </div>
</template>
