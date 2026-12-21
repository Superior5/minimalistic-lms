import { workspaceById, type WorkspaceId } from './navigation'

export const WORKSPACE_KEY = 'hikma.workspace'

export type WorkspaceStorage = Pick<Storage, 'getItem' | 'setItem'>

export function readStoredWorkspace(
  storage: WorkspaceStorage | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
): WorkspaceId | null {
  if (!storage) return null
  try {
    const value = storage.getItem(WORKSPACE_KEY)
    return value && value in workspaceById ? (value as WorkspaceId) : null
  } catch {
    return null
  }
}

export function writeStoredWorkspace(
  workspace: WorkspaceId,
  storage: WorkspaceStorage | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
): void {
  if (!storage) return
  try {
    storage.setItem(WORKSPACE_KEY, workspace)
  } catch {
    // Storage can be unavailable; the route remains the source of truth.
  }
}
