<script setup lang="ts">
import ColorSheet from './ColorSheet.vue'
</script>
<template>
  <h1 class="hk-title text-heading">Цвета</h1>
  <p>
    Терракотовый лист и тонкая линия служат для декора. Для рубрик используйте
    <span class="text-editorial">text-editorial</span>, для границ полей — border-control.
  </p>
  <div class="grid md:grid-cols-2 border border-line">
    <ColorSheet theme="paper" /><ColorSheet theme="night" />
  </div>
</template>
