<script setup lang="ts">
import { ref } from 'vue'
import { Bookmark, Plus, ArrowRight, X } from 'lucide-vue-next'
import { HkButton } from '@/shared/ui/button'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkInput } from '@/shared/ui/input'
import { HkPasswordInput } from '@/shared/ui/password-input'
import { HkTextarea } from '@/shared/ui/textarea'
import { HkFormField } from '@/shared/ui/form-field'
defineProps<{ kind: string }>()
const title = ref('Бинарный поиск'),
  text = ref(''),
  password = ref(''),
  saved = ref(false),
  count = ref(0),
  invalid = ref(true)
const sizes = ['sm', 'md', 'lg'] as const
const variants = {
  primary: 'Добавить',
  secondary: 'Изменить',
  ghost: 'Отменить',
  danger: 'Удалить',
} as const
</script>
<template>
  <div class="space-y-6 max-w-3xl">
    <template v-if="kind === 'Button'">
      <div v-for="size in sizes" :key="size" class="grid grid-cols-2 gap-3 items-center sm:flex">
        <span class="font-mono text-muted-ink w-8 col-span-2">{{ size }}</span>
        <HkButton
          v-for="(label, variant) in variants"
          :key="variant"
          :size
          :variant
          @click="count++"
          >{{ label }}</HkButton
        >
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <HkButton @click="count++"
          ><template #leading><Plus /></template>Добавить</HkButton
        >
        <HkButton loading
          ><template #leading><Plus /></template>Добавить</HkButton
        >
        <HkButton disabled>Недоступно</HkButton>
        <HkButton variant="secondary" @click="count++"
          >Продолжить<template #trailing><ArrowRight /></template
        ></HkButton>
      </div>
      <p role="status">Нажатий — {{ count }}</p>
    </template>
    <template v-else-if="kind === 'IconButton'">
      <div class="flex gap-4 items-center">
        <HkIconButton
          v-for="size in sizes"
          :key="size"
          :size
          variant="secondary"
          label="Закладка"
          :aria-pressed="saved"
          @click="saved = !saved"
          ><Bookmark :fill="saved ? 'currentColor' : 'none'" /></HkIconButton
        ><HkIconButton disabled label="Закрыть"><X /></HkIconButton>
      </div>
      <p role="status">{{ saved ? 'Закладка добавлена' : 'Добавьте закладку любого размера' }}</p>
    </template>
    <form
      v-else-if="kind === 'FormField'"
      class="max-w-md space-y-5"
      novalidate
      @submit.prevent="count++"
    >
      <HkFormField
        label="Баллы"
        hint="Максимум за практикум — 100"
        :error="invalid ? 'Введите число от 0 до 100' : undefined"
        required
      >
        <HkInput
          v-model="text"
          name="score"
          inputmode="numeric"
          placeholder="Например, 85"
          @input="invalid = false"
        />
      </HkFormField>
      <HkFormField label="Пароль"
        ><HkPasswordInput v-model="password" autocomplete="off"
      /></HkFormField>
      <div class="flex flex-wrap gap-3">
        <HkButton type="submit">Отправить</HkButton
        ><HkButton variant="secondary" @click="invalid = !invalid">{{
          invalid ? 'Убрать ошибку' : 'Показать ошибку'
        }}</HkButton>
        <HkIconButton label="Очистить баллы" @click="text = ''"><X /></HkIconButton>
      </div>
      <p role="status">Отправок — {{ count }}</p>
    </form>
    <div v-else class="max-w-md space-y-5">
      <HkFormField
        v-if="kind === 'PasswordInput'"
        label="Новый пароль"
        hint="Используйте только вымышленное значение"
        ><HkPasswordInput v-model="password" autocomplete="new-password"
      /></HkFormField>
      <template v-else>
        <HkFormField
          v-for="state in ['Обычное', 'Только чтение', 'Недоступно', 'Ошибка']"
          :key="state"
          :label="state"
          :error="state === 'Ошибка' ? 'Уточните название материала' : undefined"
        >
          <component
            :is="kind === 'Input' ? HkInput : HkTextarea"
            v-model="title"
            :readonly="state === 'Только чтение'"
            :disabled="state === 'Недоступно'"
            :maxlength="140"
            placeholder="Название материала"
          />
        </HkFormField>
      </template>
    </div>
  </div>
</template>
