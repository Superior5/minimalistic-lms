<script setup lang="ts">
import type { EnrollmentDiffItem } from '../api/coursesApi'
import { personFullName } from '../model/format'
import {
  enrollmentReasonLabel,
  enrollmentStatusLabels,
  manualOverrideLabels,
  syncActionLabels,
  syncActionTones,
} from '../model/status'
import { HkBadge } from '@/shared/ui/badge'
import { HkCheckbox } from '@/shared/ui/checkbox'

const props = defineProps<{
  item: EnrollmentDiffItem
  selected?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{ select: [checked: boolean] }>()
</script>

<template>
  <li class="p-4">
    <div class="min-w-0 space-y-2">
      <HkCheckbox
        v-if="item.proposedAction !== 'NONE'"
        :label="personFullName(item.student)"
        :model-value="props.selected ?? false"
        :disabled="props.disabled"
        @update:model-value="emit('select', $event)"
      />
      <p v-else class="hk-table text-heading font-medium">
        {{ personFullName(item.student) }}
      </p>
      <p class="hk-caption text-muted-ink">{{ item.student.email }}</p>
      <div class="flex flex-wrap items-center gap-2">
        <HkBadge
          class="shrink-0 whitespace-nowrap"
          :label="syncActionLabels[item.proposedAction]"
          :tone="syncActionTones[item.proposedAction]"
        />
        <HkBadge
          v-if="item.currentStatus"
          class="shrink-0 whitespace-nowrap"
          :label="'Сейчас: ' + enrollmentStatusLabels[item.currentStatus]"
          tone="neutral"
        />
        <HkBadge
          v-if="item.manualOverride"
          class="shrink-0 whitespace-nowrap"
          :label="manualOverrideLabels[item.manualOverride]"
          :tone="item.manualOverride === 'INCLUDE' ? 'info' : 'warning'"
        />
      </div>
      <p v-if="item.grounds.length" class="hk-caption text-muted-ink">
        Основания:
        {{ item.grounds.map((ground) => `${ground.groupCode} — ${ground.groupName}`).join('; ') }}
      </p>
      <p v-if="item.reason" class="hk-caption text-muted-ink">
        Причина: {{ enrollmentReasonLabel(item.reason) }}
      </p>
    </div>
  </li>
</template>
