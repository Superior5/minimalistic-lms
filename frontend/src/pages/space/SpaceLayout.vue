<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  CircleUserRound,
  ClipboardList,
  GraduationCap,
  LayoutGrid,
  Menu,
  Moon,
  Sun,
  Users,
  UsersRound,
} from 'lucide-vue-next'
import { useAuth } from '@/modules/auth'
import {
  roleLabels,
  workspaceById,
  workspaceDefinitions,
  workspacesForRoles,
  type WorkspaceId,
} from '@/modules/space'
import { useSettings } from '@/modules/settings'
import { enterPage } from '@/shared/motion'
import HikmaLogo from '@/shared/brand/HikmaLogo.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkSwitch } from '@/shared/ui/switch'

const route = useRoute()
const router = useRouter()
const { state, logout } = useAuth()
const settings = useSettings()
const mobileOpen = ref(false)

const icons = {
  teachers: GraduationCap,
  academic: CalendarDays,
  students: UsersRound,
  groups: Users,
  memberships: ClipboardList,
  learning: BookOpen,
} as const

const accountItems = [{ id: 'logout', label: 'Выйти', danger: true }] as const
const roles = computed(() => state.user?.roles ?? [])
const availableWorkspaces = computed(() => workspacesForRoles(roles.value))
const activeWorkspace = computed(() => {
  const id = route.meta.workspace ?? (workspaceDefinitions[0]?.id as WorkspaceId)
  return workspaceById[id] ?? workspaceDefinitions[0]!
})
const sections = computed(() => activeWorkspace.value.sections)
const workspaceItems = computed(() =>
  availableWorkspaces.value.map((workspace) => ({ id: workspace.id, label: workspace.label })),
)
const fullName = computed(
  () =>
    [state.user?.firstName, state.user?.lastName].filter(Boolean).join(' ') ||
    state.user?.email ||
    '',
)
const motionEnabled = computed({
  get: () => settings.state.motion,
  set: (value: boolean) => settings.setMotion(value),
})

function accountSelected(id: string) {
  if (id !== 'logout') return
  logout()
  void router.replace({ name: 'login' })
}

function workspaceSelected(id: string) {
  if (id === activeWorkspace.value.id) return
  const target = workspaceById[id as WorkspaceId]
  if (target) void router.push({ name: target.name })
}

function closeMobile() {
  mobileOpen.value = false
}

function workspaceSelectedFromMobile(id: string) {
  closeMobile()
  workspaceSelected(id)
}

function enterChild(element: Element, done: () => void) {
  enterPage(element, done, {
    enabled: motionEnabled.value,
    variant: route.meta.pageTransition ?? 'rise',
  })
}
</script>

<template>
  <div class="bg-page text-ink flex min-h-screen flex-col">
    <a href="#space-main" class="skip-link rounded-control">Перейти к содержимому</a>

    <header class="border-line bg-page sticky top-0 z-(--hk-z-header) border-b">
      <div
        class="mx-auto flex h-16 max-w-(--hk-content-max) items-center justify-between gap-3 px-(--hk-gutter)"
      >
        <RouterLink
          to="/"
          class="hk-trigger inline-flex rounded-control py-2"
          aria-label="Хикма — на главную"
        >
          <HikmaLogo horizontal label="" class="hk-hover h-auto w-28 sm:w-32" />
        </RouterLink>

        <div class="flex items-center gap-1 sm:gap-2">
          <HkIconButton
            :label="settings.state.theme === 'night' ? 'Светлая тема' : 'Тёмная тема'"
            @click="settings.toggleTheme()"
          >
            <Sun v-if="settings.state.theme === 'night'" /><Moon v-else />
          </HkIconButton>
          <div class="hidden items-center sm:flex">
            <HkSwitch v-model="motionEnabled" label="Движение" />
          </div>
          <HkDropdownMenu :items="accountItems" @select="accountSelected">
            <HkIconButton label="Меню аккаунта"><CircleUserRound /></HkIconButton>
          </HkDropdownMenu>
          <div class="flex items-center lg:hidden">
            <HkDialog v-model:open="mobileOpen" title="Разделы">
              <template #trigger>
                <HkIconButton label="Открыть меню"><Menu /></HkIconButton>
              </template>
              <div class="border-line mb-5 border-b pb-4">
                <p class="hk-label tracking-normal">Рабочая область</p>
                <div class="mt-2 flex flex-wrap gap-2">
                  <HkButton
                    v-for="workspace in availableWorkspaces"
                    :key="workspace.id"
                    type="button"
                    size="sm"
                    :variant="workspace.id === activeWorkspace.id ? 'primary' : 'secondary'"
                    @click="workspaceSelectedFromMobile(workspace.id)"
                  >
                    {{ workspace.label }}
                  </HkButton>
                </div>
                <p class="hk-caption text-muted-ink mt-2">{{ activeWorkspace.description }}</p>
              </div>
              <nav aria-label="Разделы" class="space-y-1">
                <RouterLink
                  :to="{ name: activeWorkspace.name }"
                  class="space-nav-link"
                  :class="{ 'is-current': route.name === activeWorkspace.name }"
                  :aria-current="route.name === activeWorkspace.name ? 'page' : undefined"
                  @click="closeMobile"
                >
                  <LayoutGrid :size="18" aria-hidden="true" />
                  <span class="min-w-0 flex-1">Обзор</span>
                </RouterLink>
                <RouterLink
                  v-for="section in sections"
                  :key="section.id"
                  :to="section.path"
                  class="space-nav-link"
                  :class="{ 'is-current': route.name === section.name }"
                  :aria-current="route.name === section.name ? 'page' : undefined"
                  @click="closeMobile"
                >
                  <component
                    :is="icons[section.id as keyof typeof icons]"
                    :size="18"
                    aria-hidden="true"
                  />
                  <span class="min-w-0 flex-1">{{ section.label }}</span>
                  <HkBadge v-if="section.comingSoon" label="Скоро" />
                </RouterLink>
              </nav>
              <div class="border-line mt-6 space-y-3 border-t pt-5">
                <p class="hk-table font-medium text-heading">{{ fullName }}</p>
                <p class="hk-caption text-muted-ink">{{ state.user?.email }}</p>
                <div class="flex flex-wrap gap-2">
                  <HkBadge
                    v-for="role in roles"
                    :key="role"
                    :label="roleLabels[role]"
                    tone="neutral"
                  />
                </div>
                <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <HkSwitch v-model="motionEnabled" label="Движение" />
                  <HkButton type="button" variant="secondary" @click="accountSelected('logout')">
                    Выйти
                  </HkButton>
                </div>
              </div>
            </HkDialog>
          </div>
        </div>
      </div>
    </header>

    <div class="mx-auto flex w-full max-w-(--hk-content-max) flex-1 gap-0 px-(--hk-gutter)">
      <aside
        class="border-line hidden w-64 shrink-0 flex-col border-r py-8 pr-6 lg:flex"
        aria-label="Боковая навигация"
      >
        <div class="border-line mb-6 border-b pb-5">
          <p class="hk-label text-editorial">Рабочая область</p>
          <HkDropdownMenu
            v-if="availableWorkspaces.length > 1"
            :items="workspaceItems"
            @select="workspaceSelected"
          >
            <HkButton
              variant="secondary"
              size="sm"
              class="mt-2 w-full"
              :aria-label="'Рабочая область: ' + activeWorkspace.label"
            >
              {{ activeWorkspace.label }}
              <template #trailing><ChevronDown :size="16" /></template>
            </HkButton>
          </HkDropdownMenu>
          <p v-else class="hk-table font-medium text-heading mt-2">{{ activeWorkspace.label }}</p>
          <p class="hk-caption text-muted-ink mt-2">{{ activeWorkspace.description }}</p>
        </div>

        <nav aria-label="Разделы" class="space-y-1">
          <RouterLink
            :to="{ name: activeWorkspace.name }"
            class="space-nav-link"
            :class="{ 'is-current': route.name === activeWorkspace.name }"
            :aria-current="route.name === activeWorkspace.name ? 'page' : undefined"
          >
            <LayoutGrid :size="18" aria-hidden="true" />
            <span class="min-w-0 flex-1">Обзор</span>
          </RouterLink>
          <RouterLink
            v-for="section in sections"
            :key="section.id"
            :to="section.path"
            class="space-nav-link"
            :class="{ 'is-current': route.name === section.name }"
            :aria-current="route.name === section.name ? 'page' : undefined"
          >
            <component
              :is="icons[section.id as keyof typeof icons]"
              :size="18"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">{{ section.label }}</span>
            <HkBadge v-if="section.comingSoon" label="Скоро" />
          </RouterLink>
        </nav>

        <div class="border-line mt-auto space-y-2 border-t pt-5">
          <p class="hk-table font-medium text-heading">{{ fullName }}</p>
          <p class="hk-caption text-muted-ink">{{ state.user?.email }}</p>
          <div class="flex flex-wrap gap-2 pt-1">
            <HkBadge v-for="role in roles" :key="role" :label="roleLabels[role]" tone="neutral" />
          </div>
        </div>
      </aside>

      <main id="space-main" tabindex="-1" class="min-w-0 flex-1 py-8 lg:pl-10">
        <RouterView v-slot="{ Component, route: childRoute }">
          <Transition :css="false" @enter="enterChild">
            <div :key="childRoute.path" class="min-w-0">
              <component :is="Component" />
            </div>
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>

<style scoped>
.skip-link {
  position: absolute;
  top: -8rem;
  left: var(--hk-space-4);
  z-index: var(--hk-z-skip-link);
  padding: var(--hk-space-2) var(--hk-space-4);
  border: var(--hk-hairline) solid var(--hk-border-control);
  background: var(--hk-bg-surface);
  color: var(--hk-text-link);
  font: var(--hk-type-ui);
  text-decoration: underline;
  text-underline-offset: 4px;
  transition: top var(--hk-time-fast) var(--hk-ease-out);
}
.skip-link:focus {
  top: var(--hk-space-4);
}
.space-nav-link {
  display: flex;
  align-items: center;
  gap: var(--hk-space-3);
  min-height: var(--hk-hit-target);
  padding: var(--hk-space-2) var(--hk-space-3);
  border-radius: var(--hk-radius-control);
  color: var(--hk-text-secondary);
  font: var(--hk-type-ui);
  transition:
    background-color var(--hk-time-fast) var(--hk-ease-out),
    color var(--hk-time-fast) var(--hk-ease-out);
}
.space-nav-link:hover {
  background: var(--hk-bg-subtle);
  color: var(--hk-text-primary);
}
.space-nav-link.is-current {
  background: var(--hk-bg-selected);
  color: var(--hk-brand-ink);
  font-weight: 500;
}
.space-nav-link :deep(svg) {
  flex: none;
}
</style>
