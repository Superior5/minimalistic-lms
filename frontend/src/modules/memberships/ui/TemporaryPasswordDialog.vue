<script setup lang="ts">
import { ref, watch } from 'vue'
import { Check, Copy } from 'lucide-vue-next'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  password: string
  studentName: string
  email: string
}>()

const open = defineModel<boolean>('open', { default: false })
const closing = ref(false)
function requestClose(value: boolean) {
  if (value) return
  if (copied.value) open.value = false
  else closing.value = true
}
const copied = ref(false)
const copyError = ref('')

watch(open, (value) => {
  closing.value = false
  if (value) return
  copied.value = false
  copyError.value = ''
})

watch(
  () => props.password,
  () => {
    copied.value = false
    copyError.value = ''
  },
)

async function copyPassword() {
  copyError.value = ''
  if (!navigator.clipboard?.writeText) {
    copyError.value = 'Буфер обмена недоступен. Выделите пароль и скопируйте вручную.'
    return
  }
  try {
    await navigator.clipboard.writeText(props.password)
    copied.value = true
  } catch {
    copyError.value = 'Не удалось скопировать пароль. Выделите его и скопируйте вручную.'
  }
}
</script>

<template>
  <HkDialog :open="open" @update:open="requestClose" title="Временный пароль">
    <div class="space-y-4">
      <HkNote tone="warning" title="Пароль показывается один раз">
        <span class="hk-caption">
          Передайте его студенту безопасным способом. При первом входе потребуется сменить пароль.
        </span>
      </HkNote>
      <div>
        <p class="hk-table font-medium text-heading">{{ studentName }}</p>
        <p class="hk-caption text-muted-ink">{{ email }}</p>
      </div>
      <code
        class="hk-code rounded-control border-line block select-all border px-3 py-2 break-all"
        >{{ password }}</code
      >
      <p v-if="copied" role="status" class="hk-caption text-success-ink">Пароль скопирован.</p>
      <p v-if="copyError" role="alert" class="hk-caption text-danger-ink">{{ copyError }}</p>
    </div>
    <HkNote v-if="closing && !copied" tone="warning" role="alert">
      Вы сохранили пароль? После закрытия его нельзя посмотреть снова.
    </HkNote>
    <template #actions>
      <HkButton type="button" variant="secondary" @click="copyPassword">
        <template #leading> <Check v-if="copied" /><Copy v-else /> </template>
        Скопировать
      </HkButton>
      <HkButton v-if="closing && !copied" @click="open = false">Да, закрыть</HkButton>
      <HkButton v-else @click="open = false">Готово</HkButton>
    </template>
  </HkDialog>
</template>
