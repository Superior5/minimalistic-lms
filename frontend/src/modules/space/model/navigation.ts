import type { RoleCode } from '@/shared/api'

export type WorkspaceId = 'admin' | 'teacher' | 'student'

export interface SpaceSection {
  id: 'teachers' | 'academic' | 'students' | 'groups' | 'memberships' | 'learning'
  name: string
  path: string
  label: string
  description: string
  stage: string
  comingSoon: boolean
}

export interface SpaceWorkspace {
  id: WorkspaceId
  name: string
  path: string
  label: string
  description: string
  roles: readonly RoleCode[]
  sections: readonly SpaceSection[]
}

function section(
  workspace: WorkspaceId,
  id: SpaceSection['id'],
  label: string,
  description: string,
  stage: string,
  comingSoon = true,
): SpaceSection {
  return {
    id,
    name: `space-${workspace}-${id}`,
    path: `/space/${workspace}/${id}`,
    label,
    description,
    stage,
    comingSoon,
  }
}

function workspace(
  id: WorkspaceId,
  label: string,
  description: string,
  roles: readonly RoleCode[],
  sections: readonly SpaceSection[],
): SpaceWorkspace {
  return {
    id,
    name: `space-${id}`,
    path: `/space/${id}`,
    label,
    description,
    roles,
    sections,
  }
}

export const workspaceDefinitions: readonly SpaceWorkspace[] = [
  workspace(
    'admin',
    'Администрирование',
    'Управление пользователями и учебным календарём.',
    ['ADMIN'],
    [
      section(
        'admin',
        'teachers',
        'Преподаватели',
        'Управление преподавателями, профилями и доступом.',
        'F4',
        false,
      ),
      section(
        'admin',
        'academic',
        'Календарь',
        'Учебные годы, семестры и их состояния.',
        'F5',
        false,
      ),
      section('admin', 'students', 'Студенты', 'Профили студентов и учебные группы.', 'F6', false),
    ],
  ),
  workspace(
    'teacher',
    'Преподавание',
    'Группы, студенты и учебный процесс преподавателя.',
    ['TEACHER'],
    [
      section(
        'teacher',
        'academic',
        'Календарь',
        'Учебные годы, семестры и их состояния.',
        'F5',
        false,
      ),
      section('teacher', 'students', 'Студенты', 'Студенты ваших учебных групп.', 'F6', false),
      section(
        'teacher',
        'groups',
        'Группы',
        'Личные группы преподавателя и их годовые составы.',
        'F6.1',
        false,
      ),
      section(
        'teacher',
        'memberships',
        'Зачисления',
        'Периоды обучения, переводы и восстановления.',
        'F6.2',
        false,
      ),
    ],
  ),
  workspace(
    'student',
    'Обучение',
    'Материалы, задания и учебный прогресс.',
    ['STUDENT'],
    [section('student', 'learning', 'Обучение', 'Материалы, задания и учебный прогресс.', 'F7+')],
  ),
]

export const workspaceById = Object.fromEntries(
  workspaceDefinitions.map((item) => [item.id, item]),
) as Record<WorkspaceId, SpaceWorkspace>

export const workspaceIds: readonly WorkspaceId[] = workspaceDefinitions.map((item) => item.id)

export function workspacesForRoles(roles: readonly RoleCode[]): SpaceWorkspace[] {
  return workspaceDefinitions.filter((item) => item.roles.some((role) => roles.includes(role)))
}

export function resolveWorkspace(
  roles: readonly RoleCode[],
  preferred: WorkspaceId | null = null,
): SpaceWorkspace | undefined {
  const available = workspacesForRoles(roles)
  if (preferred) {
    const stored = available.find((item) => item.id === preferred)
    if (stored) return stored
  }
  return available[0]
}

export function sectionsForRoles(roles: readonly RoleCode[]): SpaceSection[] {
  return workspacesForRoles(roles).flatMap((item) => item.sections)
}

export const roleLabels: Record<RoleCode, string> = {
  ADMIN: 'Администратор',
  TEACHER: 'Преподаватель',
  STUDENT: 'Студент',
}
