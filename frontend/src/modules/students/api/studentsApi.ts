import { useApi, type AuthenticatedApi, type components } from '@/shared/api'

export type AdminStudent = components['schemas']['AdminStudent']
export type AdminStudentsPage = components['schemas']['AdminStudentsPage']
export type TeacherStudent = components['schemas']['TeacherStudent']
export type TeacherStudentsPage = components['schemas']['TeacherStudentsPage']
export type HistoryRecord = components['schemas']['HistoryRecord']
export type HistoryPage = components['schemas']['HistoryPage']
export type CreateStudentDto = components['schemas']['CreateStudentDto']
export type UpdateStudentDto = components['schemas']['UpdateStudentDto']
export type CreatedStudent = components['schemas']['CreatedStudent']
export type ResetStudentPassword = components['schemas']['ResetStudentPassword']
export type MembershipStatus = HistoryRecord['status']
export type GroupView = components['schemas']['GroupView']
export type StateView = components['schemas']['StateView']
type GroupStatus = GroupView['status']

export interface AdminStudentListQuery {
  page: number
  limit: number
  search?: string
  isActive?: boolean
}

export interface TeacherStudentListQuery extends AdminStudentListQuery {
  groupId?: string
  academicYearId?: string
  membershipStatus?: MembershipStatus
}

export interface StudentHistoryQuery {
  page: number
  limit: number
  groupId?: string
  academicYearId?: string
  status?: MembershipStatus
}

export function createStudentsApi(api: AuthenticatedApi) {
  return {
    adminList(query: AdminStudentListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/admin/students', {
          params: { query },
          headers,
          signal,
        }),
      )
    },
    adminGet(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/admin/students/{studentId}', {
          params: { path: { studentId: id } },
          headers,
          signal,
        }),
      )
    },
    adminCreate(body: CreateStudentDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/admin/students', {
          body,
          headers,
          signal,
        }),
      )
    },
    adminUpdate(id: string, body: UpdateStudentDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/students/{studentId}', {
          params: { path: { studentId: id } },
          body,
          headers,
          signal,
        }),
      )
    },
    adminSetStatus(id: string, isActive: boolean) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/students/{studentId}/status', {
          params: { path: { studentId: id } },
          body: { isActive },
          headers,
          signal,
        }),
      )
    },
    adminResetPassword(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/admin/students/{studentId}/reset-password', {
          params: { path: { studentId: id } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    teacherList(query: TeacherStudentListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/students', {
          params: { query },
          headers,
          signal,
        }),
      )
    },
    teacherGet(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/students/{studentId}', {
          params: { path: { studentId: id } },
          headers,
          signal,
        }),
      )
    },
    teacherHistory(id: string, query: StudentHistoryQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/students/{studentId}/memberships', {
          params: { path: { studentId: id }, query },
          headers,
          signal,
        }),
      )
    },
    async ownedGroups(): Promise<GroupView[]> {
      const statuses: readonly GroupStatus[] = ['ACTIVE', 'ARCHIVED', 'GRADUATED']
      const pages = await Promise.all(
        statuses.map(async (status) => {
          const items: GroupView[] = []
          let page = 1
          let totalPages = 1
          do {
            const result = await api.request(({ client, headers, signal }) =>
              client.GET('/teacher/groups', {
                params: { query: { page, limit: 100, status } },
                headers,
                signal,
              }),
            )
            items.push(...result.items)
            totalPages = result.totalPages
            page++
          } while (page <= totalPages)
          return items
        }),
      )
      const groups = new Map<string, GroupView>()
      for (const page of pages) {
        for (const group of page) groups.set(group.id, group)
      }
      return [...groups.values()].sort((left, right) => left.name.localeCompare(right.name, 'ru'))
    },
    groupYears(groupId: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/groups/{groupId}/academic-years', {
          params: { path: { groupId } },
          headers,
          signal,
        }),
      )
    },
  }
}

export function useStudentsApi() {
  return createStudentsApi(useApi())
}
