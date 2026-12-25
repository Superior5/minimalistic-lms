<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { TransferMembershipDto } from '../api/membershipsApi'
import type { TransferTargetOption } from '../model/context'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  studentName: string
  sourceLabel: string
  targets: readonly TransferTargetOption[]
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ confirm: [payload: TransferMembershipDto] }>()
const open = defineModel<boolean>('open', { default: false })
const targetId = ref('')
const submitted = ref(false)

const options = computed(() =>
  props.targets.map((target) => ({ value: target.value, label: target.label })),
)

watch(open, (isOpen) => {
  if (!isOpen) return
  targetId.value = ''
  submitted.value = false
})

const targetError = computed(() => {
  if (!submitted.value) return ''
  if (!targetId.value) return 'Выберите целевую группу и состав'
  return ''
})

function submit() {
  submitted.value = true
  const target = props.targets.find((item) => item.value === targetId.value)
  if (!target || props.saving) return
  emit('confirm', {
    targetGroupId: target.groupId,
    targetGroupAcademicYearId: target.value,
  })
}
</script>

<template>
  <HkDialog
    v-model:open="open"
    title="Перевести студента"
    :description="`Студент ${studentName} будет переведён из состава «${sourceLabel}». Текущий период закроется как «Переведён», новый начнётся сейчас.`"
  >
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <HkNote v-if="!targets.length" tone="warning">
        <span class="hk-caption">
          Нет доступных целевых групп: нужна другая активная группа преподавателя с активным годовым
          составом в том же открытом учебном году.
        </span>
      </HkNote>
      <HkFormField label="Целевая группа и годовой состав" :error="targetError" required>
        <HkSelect
          v-model="targetId"
          :options="options"
          :disabled="saving"
          :invalid="!!targetError"
        />
      </HkFormField>
      <HkNote tone="note">
        <span class="hk-caption">
          Перевод возможен только между вашими активными группами одного учебного года.
        </span>
      </HkNote>
      <div class="flex flex-wrap justify-end gap-3 pt-2">
        <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
          Отмена
        </HkButton>
        <HkButton type="submit" :loading="saving" :disabled="!targets.length">Перевести</HkButton>
      </div>
    </form>
  </HkDialog>
</template>
