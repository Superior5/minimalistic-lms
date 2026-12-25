import { useApi, type AuthenticatedApi, type components } from '@/shared/api'

export type GroupView = components['schemas']['GroupView']
export type GroupStatus = GroupView['status']
export type GroupsPage = components['schemas']['GroupsPage']
export type StateView = components['schemas']['StateView']
export type StateStatus = StateView['status']
export type YearView = components['schemas']['YearView']
export type CreateGroupDto = components['schemas']['CreateGroupDto']
export type CreatedGroup = components['schemas']['CreatedGroup']
export type UpdateGroupDto = components['schemas']['UpdateGroupDto']
export type CreateGroupAcademicYearDto = components['schemas']['CreateGroupAcademicYearDto']
export type UpdateGroupAcademicYearDto = components['schemas']['UpdateGroupAcademicYearDto']

export interface GroupListQuery {
  page: number
  limit: number
  search?: string
  status: GroupStatus
  academicYearId?: string
  studyYear?: number
}

export function createGroupsApi(api: AuthenticatedApi) {
  return {
    list(query: GroupListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/groups', {
          params: { query },
          headers,
          signal,
        }),
      )
    },
    get(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/groups/{groupId}', {
          params: { path: { groupId: id } },
          headers,
          signal,
        }),
      )
    },
    create(body: CreateGroupDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/teacher/groups', {
          body,
          headers,
          signal,
        }),
      )
    },
    update(id: string, body: UpdateGroupDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/teacher/groups/{groupId}', {
          params: { path: { groupId: id } },
          body,
          headers,
          signal,
        }),
      )
    },
    archive(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/teacher/groups/{groupId}/archive', {
          params: { path: { groupId: id } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    states(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/groups/{groupId}/academic-years', {
          params: { path: { groupId: id } },
          headers,
          signal,
        }),
      )
    },
    createState(groupId: string, body: CreateGroupAcademicYearDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/teacher/groups/{groupId}/academic-years', {
          params: { path: { groupId } },
          body,
          headers,
          signal,
        }),
      )
    },
    updateState(groupId: string, stateId: string, body: UpdateGroupAcademicYearDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/teacher/groups/{groupId}/academic-years/{groupYearId}', {
          params: { path: { groupId, groupYearId: stateId } },
          body,
          headers,
          signal,
        }),
      )
    },
    archiveState(groupId: string, stateId: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/teacher/groups/{groupId}/academic-years/{groupYearId}/archive', {
          params: { path: { groupId, groupYearId: stateId } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    async academicYears(): Promise<YearView[]> {
      const years: YearView[] = []
      let page = 1
      let totalPages = 1
      do {
        const result = await api.request(({ client, headers, signal }) =>
          client.GET('/academic-years', {
            params: { query: { page, limit: 100 } },
            headers,
            signal,
          }),
        )
        years.push(...result.items)
        totalPages = result.totalPages
        page++
      } while (page <= totalPages)
      return years
    },
  }
}

export function useGroupsApi() {
  return createGroupsApi(useApi())
}
