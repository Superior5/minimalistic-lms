<script setup lang="ts">
import { computed } from 'vue'
import AdminStudentsWorkspace from './AdminStudentsWorkspace.vue'
import TeacherStudentsWorkspace from './TeacherStudentsWorkspace.vue'

const props = defineProps<{
  notify: (message: string) => void
  mode: 'admin' | 'teacher'
  currentUserId?: string
}>()

const isAdmin = computed(() => props.mode === 'admin')
</script>

<template>
  <AdminStudentsWorkspace
    v-if="isAdmin"
    :notify="props.notify"
    :current-user-id="props.currentUserId"
  />
  <TeacherStudentsWorkspace v-else :notify="props.notify" />
</template>
