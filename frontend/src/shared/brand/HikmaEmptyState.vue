<script setup lang="ts">
import HikmaIllustration from './HikmaIllustration.vue'
defineProps<{
  subject:
    | 'years'
    | 'terms'
    | 'teachers'
    | 'students'
    | 'groups'
    | 'memberships'
    | 'subjects'
    | 'courses'
    | 'offerings'
    | 'enrollments'
  title: string
}>()
</script>
<template>
  <div class="border-line border-t px-3 py-6 text-center">
    <HikmaIllustration :subject="subject" />
    <p class="hk-table text-heading font-medium">{{ title }}</p>
    <p class="hk-caption text-muted-ink mt-2"><slot /></p>
  </div>
</template>
