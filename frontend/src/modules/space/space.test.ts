import { describe, expect, it } from 'vitest'
import { resolveWorkspace, workspaceById, workspacesForRoles } from './model/navigation'
import { readStoredWorkspace, writeStoredWorkspace } from './model/storage'

describe('space workspaces', () => {
  it('maps roles to their workspaces in priority order', () => {
    expect(workspacesForRoles(['STUDENT', 'TEACHER']).map((item) => item.id)).toEqual([
      'teacher',
      'student',
    ])
    expect(resolveWorkspace(['ADMIN', 'TEACHER'])?.id).toBe('admin')
    expect(resolveWorkspace(['ADMIN', 'TEACHER'], 'teacher')?.id).toBe('teacher')
    expect(resolveWorkspace(['TEACHER'], 'student')?.id).toBe('teacher')
    expect(resolveWorkspace([])).toBeUndefined()
  })

  it('offers only sections of the selected workspace', () => {
    expect(workspaceById.admin.sections.map((item) => item.id)).toEqual([
      'teachers',
      'academic',
      'students',
      'subjects',
      'courses',
    ])
    expect(workspaceById.teacher.sections.map((item) => item.id)).toEqual([
      'academic',
      'courses',
      'students',
      'groups',
      'memberships',
    ])
    expect(workspaceById.student.sections.map((item) => item.id)).toEqual(['courses'])
  })

  it('activates the academic calendar and students directories where implemented', () => {
    const adminAcademic = workspaceById.admin.sections.find((item) => item.id === 'academic')
    const teacherAcademic = workspaceById.teacher.sections.find((item) => item.id === 'academic')
    expect(adminAcademic?.comingSoon).toBe(false)
    expect(teacherAcademic?.comingSoon).toBe(false)
    expect(workspaceById.admin.sections.find((item) => item.id === 'students')?.comingSoon).toBe(
      false,
    )
    expect(workspaceById.teacher.sections.find((item) => item.id === 'students')?.comingSoon).toBe(
      false,
    )
    expect(workspaceById.teacher.sections.find((item) => item.id === 'groups')?.comingSoon).toBe(
      false,
    )
    expect(
      workspaceById.teacher.sections.find((item) => item.id === 'memberships')?.comingSoon,
    ).toBe(false)
    expect(workspaceById.admin.sections.find((item) => item.id === 'subjects')?.comingSoon).toBe(
      false,
    )
    expect(workspaceById.admin.sections.find((item) => item.id === 'courses')?.comingSoon).toBe(
      false,
    )
    expect(workspaceById.teacher.sections.find((item) => item.id === 'courses')?.comingSoon).toBe(
      false,
    )
    expect(workspaceById.student.sections.find((item) => item.id === 'courses')?.comingSoon).toBe(
      false,
    )
  })

  it('persists only known workspace identifiers', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    }
    expect(readStoredWorkspace(storage)).toBeNull()
    writeStoredWorkspace('teacher', storage)
    expect(readStoredWorkspace(storage)).toBe('teacher')
    values.set('hikma.workspace', 'unknown')
    expect(readStoredWorkspace(storage)).toBeNull()
  })
})
