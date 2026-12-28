import { createRouter, type RouterHistory, type RouteRecordRaw } from 'vue-router'
import type { AuthCoordinator, AuthStore } from '@/modules/auth'
import {
  readStoredWorkspace,
  resolveWorkspace,
  workspaceById,
  workspaceDefinitions,
  workspacesForRoles,
  writeStoredWorkspace,
  type WorkspaceId,
} from '@/modules/space'
import type { RoleCode } from '@/shared/api'
import AcademicPage from '@/pages/space/AcademicPage.vue'
import ChangePasswordPage from '@/pages/auth/ChangePasswordPage.vue'
import CoursesPage from '@/pages/space/CoursesPage.vue'
import GroupsPage from '@/pages/space/GroupsPage.vue'
import HomePage from '@/pages/common/HomePage.vue'
import MembershipsPage from '@/pages/space/MembershipsPage.vue'
import OverviewPage from '@/pages/space/OverviewPage.vue'
import PlaceholderPage from '@/pages/space/PlaceholderPage.vue'
import SpaceLayout from '@/pages/space/SpaceLayout.vue'
import StudentsPage from '@/pages/space/StudentsPage.vue'
import SubjectsPage from '@/pages/space/SubjectsPage.vue'
import TeachersPage from '@/pages/space/TeachersPage.vue'

function sectionComponent(workspace: WorkspaceId, section: string) {
  if (section === 'academic') return AcademicPage
  if (workspace === 'admin' && section === 'teachers') return TeachersPage
  if (workspace === 'admin' && section === 'subjects') return SubjectsPage
  if (section === 'courses') return CoursesPage
  if (section === 'students') return StudentsPage
  if (workspace === 'teacher' && section === 'groups') return GroupsPage
  if (workspace === 'teacher' && section === 'memberships') return MembershipsPage
  return PlaceholderPage
}

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    roles?: readonly RoleCode[]
    workspace?: WorkspaceId
    title?: string
    description?: string
    stage?: string
    pageTransition?: 'rise' | 'fade' | 'none'
  }
}

export function safeSpaceRedirect(value: unknown): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value
  if (typeof candidate !== 'string') return undefined
  if (candidate.includes('\\') || candidate.startsWith('//')) return undefined
  return /^\/space(?:\/|$|\?|#)/.test(candidate) ? candidate : undefined
}

const workspaceRoutes: RouteRecordRaw[] = workspaceDefinitions.flatMap((workspace) => [
  {
    path: workspace.id,
    name: workspace.name,
    component: OverviewPage,
    meta: {
      requiresAuth: true,
      workspace: workspace.id,
      roles: workspace.roles,
    },
  },
  {
    path: workspace.id + '/settings',
    name: workspace.name + '-settings',
    component: () => import('@/pages/space/SettingsPage.vue'),
    meta: {
      requiresAuth: true,
      workspace: workspace.id,
      roles: workspace.roles,
      title: 'Настройки',
    },
  },
  ...workspace.sections.map((section) => ({
    path: `${workspace.id}/${section.id}`,
    name: section.name,
    component: sectionComponent(workspace.id, section.id),
    meta: {
      requiresAuth: true,
      workspace: workspace.id,
      roles: workspace.roles,
      title: section.label,
      description: section.description,
      stage: section.stage,
    },
  })),
])

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomePage },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/pages/auth/LoginPage.vue'),
    meta: { pageTransition: 'none' },
  },
  { path: '/change-password', name: 'change-password', component: ChangePasswordPage },
  {
    path: '/space',
    component: SpaceLayout,
    meta: { requiresAuth: true },
    children: [
      { path: '', name: 'space', component: OverviewPage },
      ...workspaceRoutes,
      { path: ':pathMatch(.*)*', name: 'space-unknown', component: OverviewPage },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export function createAppRouter(
  history: RouterHistory,
  coordinator: AuthCoordinator,
  auth: AuthStore,
) {
  const router = createRouter({ history, routes })
  router.beforeEach(async (to) => {
    await coordinator.ready()
    const status = auth.status
    const requiresAuth = to.matched.some((record) => record.meta.requiresAuth === true)
    const roles = auth.user?.roles ?? []
    const available = workspacesForRoles(roles)
    const fallback = resolveWorkspace(roles, readStoredWorkspace())

    if (status === 'password-change-required') {
      return to.name === 'change-password' ? true : { name: 'change-password' }
    }

    if (status === 'authenticated') {
      if (to.name === 'login' || to.name === 'change-password') {
        return safeSpaceRedirect(to.query.redirect) ?? { name: 'space' }
      }

      if (to.name === 'space' || to.name === 'space-unknown') {
        if (to.name === 'space-unknown') {
          const requested = to.path.split('/').filter(Boolean)[1] as WorkspaceId | undefined
          if (
            requested &&
            workspaceById[requested] &&
            available.some((item) => item.id === requested)
          ) {
            writeStoredWorkspace(requested)
            return { name: workspaceById[requested].name }
          }
        }
        return fallback ? { name: fallback.name } : { name: 'home' }
      }

      const workspace = to.meta.workspace
      if (workspace) {
        if (!available.some((item) => item.id === workspace)) {
          return fallback ? { name: fallback.name, query: { denied: '1' } } : { name: 'home' }
        }
        writeStoredWorkspace(workspace)
        return true
      }

      const requiredRoles = to.meta.roles
      if (requiredRoles?.length && !requiredRoles.some((role) => roles.includes(role))) {
        return fallback ? { name: fallback.name, query: { denied: '1' } } : { name: 'home' }
      }
      return true
    }

    if (status === 'offline' || status === 'checking') {
      return to.name === 'login' ? true : { name: 'login' }
    }

    if (status === 'anonymous') {
      if (to.name === 'change-password' || requiresAuth) {
        return requiresAuth
          ? { name: 'login', query: { redirect: to.fullPath } }
          : { name: 'login' }
      }
      return true
    }

    return to.name === 'change-password' || requiresAuth ? { name: 'login' } : true
  })
  return router
}
