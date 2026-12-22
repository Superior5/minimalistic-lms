<script setup lang="ts">
import { BookOpen, CalendarDays, Users } from 'lucide-vue-next'

// Temporary artwork until the illustrated plates are ready.
const placeholders = { years: CalendarDays, terms: BookOpen, teachers: Users }
defineProps<{ subject: keyof typeof placeholders }>()
</script>

<template>
  <div
    aria-hidden="true"
    class="bg-subtle text-brand mx-auto mb-4 grid size-16 place-items-center rounded-full"
  >
    <component :is="placeholders[subject]" :size="30" :stroke-width="1.4" />
  </div>
</template>
