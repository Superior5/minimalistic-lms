<script setup lang="ts">
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkNote } from '@/shared/ui/note'

defineProps<{
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  loading?: boolean
  error?: string
}>()

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ confirm: [] }>()
</script>

<template>
  <HkDialog v-model:open="open" :title="title" :description="description">
    <HkNote v-if="error" tone="danger" role="alert">
      <span class="hk-caption">{{ error }}</span>
      <slot />
    </HkNote>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="loading" @click="open = false">
        Отмена
      </HkButton>
      <HkButton
        type="button"
        :variant="danger ? 'danger' : 'primary'"
        :loading="loading"
        @click="emit('confirm')"
      >
        {{ confirmLabel }}
      </HkButton>
    </template>
  </HkDialog>
</template>
