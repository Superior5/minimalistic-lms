import { useApi, type AuthenticatedApi, type components } from '@/shared/api'

export type TeacherView = components['schemas']['TeacherView']
export type TeachersPage = components['schemas']['TeachersPage']
export type CreateTeacherDto = components['schemas']['CreateTeacherDto']
export type UpdateTeacherDto = components['schemas']['UpdateTeacherDto']
export type CreatedTeacher = components['schemas']['CreatedTeacher']
export type TemporaryPassword = components['schemas']['TemporaryPassword']

export interface TeacherListQuery {
  page: number
  limit: number
  search?: string
  isActive?: boolean
}

export function createTeachersApi(api: AuthenticatedApi) {
  return {
    list(query: TeacherListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/admin/teachers', {
          params: { query },
          headers,
          signal,
        }),
      )
    },
    get(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/admin/teachers/{id}', {
          params: { path: { id } },
          headers,
          signal,
        }),
      )
    },
    create(body: CreateTeacherDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/admin/teachers', {
          body,
          headers,
          signal,
        }),
      )
    },
    update(id: string, body: UpdateTeacherDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/teachers/{id}', {
          params: { path: { id } },
          body,
          headers,
          signal,
        }),
      )
    },
    setStatus(id: string, isActive: boolean) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/teachers/{id}/status', {
          params: { path: { id } },
          body: { isActive },
          headers,
          signal,
        }),
      )
    },
    resetPassword(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/admin/teachers/{id}/reset-password', {
          params: { path: { id } },
          body: {},
          headers,
          signal,
        }),
      )
    },
  }
}

export function useTeachersApi() {
  return createTeachersApi(useApi())
}
