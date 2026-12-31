<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { safeUrl, type Inline } from '../model/document'
const MathText = defineAsyncComponent(() => import('./MathText.vue'))
defineProps<{ content: Inline[] }>()
</script>
<template>
  <template v-for="(r, i) in content" :key="i"
    ><component
      :is="r.href && (r.href.startsWith('#') || safeUrl(r.href)) ? 'a' : 'span'"
      v-if="r.type === 'text'"
      :href="r.href?.startsWith('#') ? '#el-' + r.href.slice(1) : r.href"
      :class="r.marks"
      :data-color="r.color"
      :data-background="r.background"
      class="lesson-run"
      >{{ r.text }}</component
    ><MathText v-else-if="r.type === 'formula'" :id="'el-' + r.id" :latex="r.latex" /><sup
      v-else
      :id="'el-' + r.id"
      ><a :href="'#el-' + r.footnoteId" aria-label="К сноске">⁎</a></sup
    ></template
  >
</template>
