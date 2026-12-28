import { useApi, type AuthenticatedApi, type components } from '@/shared/api'

export type MembershipView = components['schemas']['MembershipView']
export type RosterPage = components['schemas']['StudentsPage']
export type MembershipDetail = components['schemas']['MembershipDetail']
export type MembershipRecord = components['schemas']['MembershipRecord']
export type MembershipStatus = MembershipView['status']
export type CloseStatus = components['schemas']['CloseMembershipDto']['status']
export type CloseMembershipDto = components['schemas']['CloseMembershipDto']
export type TransferMembershipDto = components['schemas']['TransferMembershipDto']
export type TransferResult = components['schemas']['TransferResult']
export type NewEnrollment = components['schemas']['NewEnrollment']
export type ExistingEnrollment = components['schemas']['ExistingEnrollment']
export type CreateNewStudentEnrollmentDto = components['schemas']['CreateNewStudentEnrollmentDto']
export type ExistingStudentEnrollmentDto = components['schemas']['ExistingStudentEnrollmentDto']
export type EnrollmentRequest = CreateNewStudentEnrollmentDto | ExistingStudentEnrollmentDto
export type RolloverPreview = components['schemas']['RolloverPreview']
export type RolloverCandidate = components['schemas']['Candidate']
export type RolloverResult = components['schemas']['RolloverResult']
export type ExecuteRolloverDto = components['schemas']['ExecuteRolloverDto']
export type GroupView = components['schemas']['GroupView']
export type GroupStatus = GroupView['status']
export type StateView = components['schemas']['StateView']
export type YearView = components['schemas']['YearView']
export type StudentIdentity = components['schemas']['StudentIdentity']

export interface RosterQuery {
  page: number
  limit: number
  search?: string
  status: MembershipStatus
}

export interface MembershipLocation {
  groupId: string
  groupYearId: string
}

export interface MembershipPath extends MembershipLocation {
  membershipId: string
}

export function createMembershipsApi(api: AuthenticatedApi) {
  return {
    roster(location: MembershipLocation, query: RosterQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/groups/{groupId}/academic-years/{groupYearId}/students', {
          params: { path: location, query },
          headers,
          signal,
        }),
      )
    },
    enroll(location: MembershipLocation, body: EnrollmentRequest) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/teacher/groups/{groupId}/academic-years/{groupYearId}/students', {
          params: { path: location },
          body,
          headers,
          signal,
        }),
      )
    },
    detail(path: MembershipPath) {
      return api.request(({ client, headers, signal }) =>
        client.GET(
          '/teacher/groups/{groupId}/academic-years/{groupYearId}/memberships/{membershipId}',
          {
            params: { path },
            headers,
            signal,
          },
        ),
      )
    },
    close(path: MembershipPath, status: CloseStatus) {
      return api.request(({ client, headers, signal }) =>
        client.POST(
          '/teacher/groups/{groupId}/academic-years/{groupYearId}/memberships/{membershipId}/close',
          {
            params: { path },
            body: { status },
            headers,
            signal,
          },
        ),
      )
    },
    transfer(path: MembershipPath, body: TransferMembershipDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST(
          '/teacher/groups/{groupId}/academic-years/{groupYearId}/memberships/{membershipId}/transfer',
          {
            params: { path },
            body,
            headers,
            signal,
          },
        ),
      )
    },
    restore(path: MembershipPath) {
      return api.request(({ client, headers, signal }) =>
        client.POST(
          '/teacher/groups/{groupId}/academic-years/{groupYearId}/memberships/{membershipId}/restore',
          {
            params: { path },
            body: {},
            headers,
            signal,
          },
        ),
      )
    },
    rolloverPreview(location: MembershipLocation, targetGroupAcademicYearId: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET(
          '/teacher/groups/{groupId}/academic-years/{sourceGroupYearId}/rollover-preview',
          {
            params: {
              path: { groupId: location.groupId, sourceGroupYearId: location.groupYearId },
              query: { targetGroupAcademicYearId },
            },
            headers,
            signal,
          },
        ),
      )
    },
    executeRollover(location: MembershipLocation, body: ExecuteRolloverDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/teacher/groups/{groupId}/academic-years/{sourceGroupYearId}/rollover', {
          params: { path: { groupId: location.groupId, sourceGroupYearId: location.groupYearId } },
          body,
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
      return [...groups.values()].sort((left, right) => left.code.localeCompare(right.code, 'ru'))
    },
    groupStates(groupId: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/teacher/groups/{groupId}/academic-years', {
          params: { path: { groupId } },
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

export function useMembershipsApi() {
  return createMembershipsApi(useApi())
}
