<script setup lang="ts">
import { computed, provide, ref, inject, onMounted, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import {
  ChevronDown,
  CircleUserRound,
  Menu,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-vue-next'
import SpaceNavIcon from './SpaceNavIcon.vue'
import { useAuth } from '@/modules/auth'
import {
  roleLabels,
  workspaceById,
  workspaceDefinitions,
  workspacesForRoles,
  type WorkspaceId,
} from '@/modules/space'
import { useSettings } from '@/modules/settings'
import { bloomKey } from '@/shared/brand/bloom'
import { ornamentKey } from '@/shared/brand/ornaments'
import HikmaBand from '@/shared/brand/HikmaBand.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import { enterPage, useMotionAllowed } from '@/shared/motion'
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
provide(ornamentKey, settings.state)
const blooms = inject(bloomKey)
onMounted(() => blooms?.open(settings.state.motion && !document.hidden))
const mobileOpen = ref(false)
const motion = useMotionAllowed()
const editorCourse = computed(() =>
  route.meta.workspace !== 'student' &&
  route.name === 'space-' + route.meta.workspace + '-courses' &&
  route.query.materials === '1' &&
  typeof route.query.course === 'string'
    ? route.query.course
    : '',
)
const regularMenu = ref(true)
const editorMenu = ref(false)
watch(editorCourse, () => {
  editorMenu.value = false
})
const sidebar = computed({
  get: () => (editorCourse.value ? editorMenu.value : regularMenu.value),
  set: (value: boolean) => {
    if (editorCourse.value) editorMenu.value = value
    else regularMenu.value = value
  },
})

const accountItems = [{ id: 'logout', label: 'Выйти', danger: true }] as const
const roles = computed(() => state.user?.roles ?? [])
const availableWorkspaces = computed(() => workspacesForRoles(roles.value))
const activeWorkspace = computed(() => {
  const id = route.meta.workspace ?? (workspaceDefinitions[0]?.id as WorkspaceId)
  return workspaceById[id] ?? workspaceDefinitions[0]!
})
const settingsRoute = computed(() => ({ name: activeWorkspace.value.name + '-settings' }))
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
  <div
    class="bg-page text-ink flex min-h-screen flex-col"
    :class="{ 'sidebar-hidden': !sidebar, 'panel-motion': motion }"
  >
    <a href="#space-main" class="skip-link rounded-control">Перейти к содержимому</a>

    <header class="bg-page sticky top-0 z-(--hk-z-header) forced-colors:border-b">
      <HikmaBand class="absolute -bottom-1.5 left-0" :pattern="settings.state.border" />
      <div
        class="relative mx-auto flex h-16 max-w-(--hk-content-max) items-center justify-between gap-3 px-(--hk-gutter)"
      >
        <HikmaOrnament
          joint
          class="space-joint bg-page absolute -bottom-4.5 left-[calc(var(--hk-gutter)+16rem)] size-9 -translate-x-1/2 max-lg:!hidden"
        />
        <div class="flex items-center gap-2">
          <HkIconButton
            class="max-lg:!hidden"
            :label="sidebar ? 'Свернуть боковое меню' : 'Развернуть боковое меню'"
            :title="sidebar ? 'Свернуть боковое меню' : 'Развернуть боковое меню'"
            :aria-expanded="sidebar"
            aria-controls="space-sidebar"
            @click="sidebar = !sidebar"
            ><PanelLeftClose v-if="sidebar" /><PanelLeftOpen v-else
          /></HkIconButton>
          <RouterLink
            to="/"
            class="hk-trigger inline-flex rounded-control py-2"
            aria-label="Хикма — на главную"
          >
            <HikmaLogo horizontal label="" class="hk-hover h-auto w-28 sm:w-32" />
          </RouterLink>
        </div>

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
                  <SpaceNavIcon name="overview" :motion="motionEnabled" />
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
                  <SpaceNavIcon :name="section.id" :motion="motionEnabled" />
                  <span class="min-w-0 flex-1">{{ section.label }}</span>
                  <HkBadge v-if="section.comingSoon" label="Скоро" />
                </RouterLink>
              </nav>
              <div class="border-line mt-6 space-y-3 border-t pt-5">
                <RouterLink
                  :to="settingsRoute"
                  active-class="is-current"
                  class="space-nav-link"
                  @click="closeMobile"
                  ><SpaceNavIcon name="settings" :motion="motionEnabled" />Настройки</RouterLink
                >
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
      <div class="sticky top-16 hidden shrink-0 self-start lg:block">
        <aside
          id="space-sidebar"
          :inert="!sidebar"
          class="space-sidebar h-[calc(100dvh-4rem)] w-64 forced-colors:border-r relative"
          aria-label="Боковая навигация"
        >
          <HikmaBand
            vertical
            class="absolute inset-y-0 -right-1.5"
            :pattern="settings.state.border"
          />
          <div
            class="sidebar-inner flex h-full flex-col gap-4 overflow-y-auto overscroll-contain py-6 pr-6 pl-1.5 -ml-1.5 [overflow-wrap:anywhere]"
          >
            <div class="border-line border-b pb-4">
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
              <p v-else class="hk-table font-medium text-heading mt-2">
                {{ activeWorkspace.label }}
              </p>
              <p class="hk-caption text-muted-ink mt-2">{{ activeWorkspace.description }}</p>
            </div>

            <nav aria-label="Разделы" class="space-y-1">
              <RouterLink
                :to="{ name: activeWorkspace.name }"
                class="space-nav-link"
                :class="{ 'is-current': route.name === activeWorkspace.name }"
                :aria-current="route.name === activeWorkspace.name ? 'page' : undefined"
              >
                <SpaceNavIcon name="overview" :motion="motionEnabled" />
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
                <SpaceNavIcon :name="section.id" :motion="motionEnabled" />
                <span class="min-w-0 flex-1">{{ section.label }}</span>
                <HkBadge v-if="section.comingSoon" label="Скоро" />
              </RouterLink>
            </nav>

            <div class="border-line mt-auto space-y-2 border-t pt-3">
              <RouterLink
                :to="settingsRoute"
                active-class="is-current"
                class="space-nav-link"
                @click="closeMobile"
                ><SpaceNavIcon name="settings" :motion="motionEnabled" />Настройки</RouterLink
              >
              <p class="hk-table font-medium text-heading">{{ fullName }}</p>
              <p class="hk-caption text-muted-ink">{{ state.user?.email }}</p>
              <div class="flex flex-wrap gap-2 pt-1">
                <HkBadge
                  v-for="role in roles"
                  :key="role"
                  :label="roleLabels[role]"
                  tone="neutral"
                />
              </div>
            </div>
          </div>
        </aside>
      </div>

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
@media (min-width: 64rem) {
  .sidebar-inner {
    width: calc(16rem + var(--hk-space-1) * 1.5);
  }
  .space-sidebar {
    overflow: clip;
    overflow-clip-margin: var(--hk-space-2);
  }
  .sidebar-hidden .space-sidebar {
    width: 0;
    opacity: 0;
    border: 0;
  }
  .sidebar-hidden #space-main {
    padding-inline-start: 0;
  }
  .sidebar-hidden .space-joint {
    opacity: 0;
  }
  .panel-motion .space-sidebar {
    transition:
      width var(--hk-time-panel) var(--hk-ease-in-out),
      opacity var(--hk-time-base) var(--hk-ease-out);
  }
  .panel-motion #space-main {
    transition: padding-inline-start var(--hk-time-panel) var(--hk-ease-in-out);
  }
  .panel-motion .space-joint {
    transition: opacity var(--hk-time-base) var(--hk-ease-out);
  }
}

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
