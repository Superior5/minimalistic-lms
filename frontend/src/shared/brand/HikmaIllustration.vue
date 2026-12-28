<script setup lang="ts">
import {
  BookMarked,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  Layers,
  Library,
  Users,
  UsersRound,
} from 'lucide-vue-next'

// Temporary artwork until the illustrated plates are ready.
const placeholders = {
  years: CalendarDays,
  terms: BookOpen,
  teachers: Users,
  students: GraduationCap,
  groups: UsersRound,
  memberships: ClipboardList,
  subjects: Library,
  courses: BookMarked,
  offerings: Layers,
  enrollments: ClipboardCheck,
}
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
