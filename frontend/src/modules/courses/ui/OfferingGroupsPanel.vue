<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Ellipsis } from 'lucide-vue-next'
import {
  useCoursesApi,
  type CourseView,
  type OfferingGroupView,
  type OfferingView,
} from '../api/coursesApi'
import { courseErrorMessage } from '../model/errors'
import { formatDateTime } from '../model/format'
import ConfirmDialog from './ConfirmDialog.vue'
import GroupAssignmentDialog from './GroupAssignmentDialog.vue'
import ReasonConfirmDialog from './ReasonConfirmDialog.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSkeleton } from '@/shared/ui/skeleton'

const props = defineProps<{
  course: CourseView
  offering: OfferingView
  canAssignGroups: boolean
  periodOpen: boolean
  notify: (message: string) => void
}>()

const api = useCoursesApi()
const queryClient = useQueryClient()

const groupsQuery = useQuery({
  queryKey: computed(() => ['courses', 'offering-groups', props.course.id, props.offering.id]),
  queryFn: () => api.offeringGroups(props.course.id, props.offering.id),
})
const groups = computed(() => groupsQuery.data.value ?? [])
const loading = computed(
  () => groupsQuery.isPending.value || (groupsQuery.isError.value && groupsQuery.isFetching.value),
)
const loadError = computed(() =>
  groupsQuery.isError.value ? courseErrorMessage(groupsQuery.error.value) : '',
)

const mutable = computed(
  () =>
    props.periodOpen && props.course.status !== 'ARCHIVED' && props.offering.status !== 'ARCHIVED',
)
const canAssign = computed(
  () => mutable.value && (props.offering.status === 'DRAFT' || props.offering.status === 'ACTIVE'),
)
const activeGroupYearIds = computed(() =>
  groups.value.filter((link) => !link.endedAt).map((link) => link.groupAcademicYearId),
)

function actionsFor(link: OfferingGroupView) {
  const items: { id: string; label: string; danger?: boolean; separatorBefore?: boolean }[] = []
  if (!link.endedAt) items.push({ id: 'end', label: 'Отключить группу' })
  items.push({
    id: 'delete',
    label: 'Убрать из истории',
    danger: true,
    separatorBefore: !!link.endedAt,
  })
  return items
}

function selectAction(link: OfferingGroupView, id: string) {
  if (id === 'end') openEnd(link)
  else if (id === 'delete') openDelete(link)
}

const assignOpen = ref(false)
const assignMutation = useMutation({
  mutationFn: (groupAcademicYearId: string) =>
    api.assignGroup(props.course.id, props.offering.id, groupAcademicYearId),
})
const assignError = computed(() =>
  assignMutation.error.value ? courseErrorMessage(assignMutation.error.value) : '',
)

async function refreshGroups() {
  await queryClient.invalidateQueries({ queryKey: ['courses'] })
}

function openAssign() {
  assignMutation.reset()
  assignOpen.value = true
}

async function submitAssign(groupAcademicYearId: string) {
  try {
    const result = await assignMutation.mutateAsync(groupAcademicYearId)
    assignOpen.value = false
    await refreshGroups()
    props.notify(
      result.enrolledCount
        ? `Группа добавлена · автоматически зачислено: ${result.enrolledCount}`
        : 'Группа добавлена',
    )
  } catch {
    // The mutation error is shown inside the dialog.
  }
}

const endState = ref<OfferingGroupView | null>(null)
const endOpen = computed({
  get: () => !!endState.value,
  set: (value: boolean) => {
    if (!value) endState.value = null
  },
})
const endMutation = useMutation({
  mutationFn: ({ link, reason }: { link: OfferingGroupView; reason: string }) =>
    api.endGroup(props.course.id, props.offering.id, link.id, reason || undefined),
})
const endError = computed(() =>
  endMutation.error.value ? courseErrorMessage(endMutation.error.value) : '',
)

function openEnd(link: OfferingGroupView) {
  endMutation.reset()
  endState.value = link
}

async function confirmEnd(reason: string) {
  const link = endState.value
  if (!link) return
  try {
    await endMutation.mutateAsync({ link, reason })
    endState.value = null
    await refreshGroups()
    props.notify('Группа отключена')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}

const deleteState = ref<OfferingGroupView | null>(null)
const deleteOpen = computed({
  get: () => !!deleteState.value,
  set: (value: boolean) => {
    if (!value) deleteState.value = null
  },
})
const deleteMutation = useMutation({
  mutationFn: (link: OfferingGroupView) =>
    api.deleteGroup(props.course.id, props.offering.id, link.id),
})
const deleteError = computed(() =>
  deleteMutation.error.value ? courseErrorMessage(deleteMutation.error.value) : '',
)

function openDelete(link: OfferingGroupView) {
  deleteMutation.reset()
  deleteState.value = link
}

async function confirmDelete() {
  const link = deleteState.value
  if (!link) return
  try {
    await deleteMutation.mutateAsync(link)
    deleteState.value = null
    await refreshGroups()
    props.notify('Группа убрана из истории потока')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}

const readOnlyNote = computed(() => {
  if (!mutable.value)
    return 'Период закрыт или поток недоступен для изменений: связи групп доступны только для просмотра.'
  if (!canAssign.value) return 'Добавление групп доступно для черновика или активного потока.'
  if (!props.canAssignGroups)
    return 'Добавление групп доступно преподавателям с собственными группами. Просмотр, завершение и удаление существующих связей доступны.'
  return ''
})
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 class="hk-section text-heading">Группы потока</h3>
        <p class="hk-caption text-muted-ink">
          При добавлении группы студенты зачисляются сразу. Дальнейшие изменения нужно подтвердить.
        </p>
      </div>
      <HkButton v-if="canAssign && props.canAssignGroups" type="button" @click="openAssign">
        Добавить группу
      </HkButton>
    </div>

    <HkNote v-if="readOnlyNote" tone="note">{{ readOnlyNote }}</HkNote>

    <HkLoadingRegion :pending="loading">
      <template #loading>
        <div class="relative space-y-3" aria-busy="true">
          <HikmaLoader overlay label="Загружаем группы потока…" />
          <div
            v-for="row in 2"
            :key="row"
            class="bg-surface border-line rounded-panel space-y-2 border p-4"
          >
            <HkSkeleton width="42%" height="0.875rem" />
            <HkSkeleton width="68%" height="0.8125rem" />
          </div>
        </div>
      </template>
      <div v-if="loadError" class="space-y-4">
        <HkNote tone="danger" role="alert" title="Не удалось загрузить группы потока">
          <span class="hk-caption">{{ loadError }}</span>
        </HkNote>
        <HkButton type="button" variant="secondary" @click="groupsQuery.refetch()">
          Повторить
        </HkButton>
      </div>
      <div v-else-if="!groups.length">
        <HikmaEmptyState subject="groups" title="Группы не добавлены">
          {{
            canAssign && props.canAssignGroups
              ? 'Добавьте группу, чтобы автоматически зачислить её активных студентов.'
              : 'Связи с группами появятся после назначения.'
          }}
        </HikmaEmptyState>
      </div>
      <ul v-else class="space-y-3">
        <li
          v-for="link in groups"
          :key="link.id"
          class="bg-surface border-line rounded-panel border p-4"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="hk-table text-heading font-medium [overflow-wrap:anywhere]">
                {{ link.groupName }}
              </p>
              <p class="hk-caption text-muted-ink mt-1">
                <span class="font-mono whitespace-nowrap">{{ link.groupCode }}</span> ·
                {{ link.studyYear }} курс
              </p>
            </div>
            <div class="ml-auto flex shrink-0 items-center gap-2">
              <HkBadge
                class="shrink-0 whitespace-nowrap"
                :label="link.endedAt ? 'Завершена' : 'Активна'"
                :tone="link.endedAt ? 'neutral' : 'success'"
              />
              <HkDropdownMenu
                v-if="mutable"
                :items="actionsFor(link)"
                @select="selectAction(link, $event)"
              >
                <HkIconButton :label="'Действия с группой — ' + link.groupName">
                  <Ellipsis />
                </HkIconButton>
              </HkDropdownMenu>
            </div>
          </div>
          <dl class="hk-caption text-muted-ink mt-3 grid gap-1">
            <div class="flex flex-wrap gap-x-2">
              <dt>Добавлена:</dt>
              <dd class="tabular-nums">{{ formatDateTime(link.assignedAt) }}</dd>
            </div>
            <div v-if="link.endedAt" class="flex flex-wrap gap-x-2">
              <dt>Завершена:</dt>
              <dd class="tabular-nums">{{ formatDateTime(link.endedAt) }}</dd>
            </div>
            <div v-if="link.endReason" class="flex flex-wrap gap-x-2">
              <dt>Причина:</dt>
              <dd>{{ link.endReason }}</dd>
            </div>
          </dl>
        </li>
      </ul>
    </HkLoadingRegion>

    <GroupAssignmentDialog
      v-model:open="assignOpen"
      :course="props.course"
      :offering="props.offering"
      :assigned-group-year-ids="activeGroupYearIds"
      :saving="assignMutation.isPending.value"
      :error="assignError"
      @submit="submitAssign"
    />

    <ReasonConfirmDialog
      v-model:open="endOpen"
      title="Отключить группу?"
      :description="`Группа «${endState?.groupName ?? ''}» перестанет участвовать в потоке. Уже созданные зачисления не изменятся автоматически — проверьте вкладку «Изменения».`"
      confirm-label="Отключить группу"
      reason-label="Причина завершения"
      reason-hint="Необязательно. Сохранится в истории связи."
      :loading="endMutation.isPending.value"
      :error="endError"
      @confirm="confirmEnd"
    />

    <ConfirmDialog
      v-model:open="deleteOpen"
      title="Убрать группу из истории потока?"
      :description="`Запись об участии группы «${deleteState?.groupName ?? ''}» будет удалена навсегда. Сама группа сохранится. Это возможно только в открытом периоде, если через группу никого не зачисляли.`"
      confirm-label="Убрать из истории"
      danger
      :loading="deleteMutation.isPending.value"
      :error="deleteError"
      @confirm="confirmDelete"
    />
  </section>
</template>
