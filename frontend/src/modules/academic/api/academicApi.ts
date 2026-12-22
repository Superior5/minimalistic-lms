import { ApiError, useApi, type AuthenticatedApi, type components } from '@/shared/api'

export type YearView = components['schemas']['YearView']
export type YearsPage = components['schemas']['YearsPage']
export type TermView = components['schemas']['TermView']
export type YearStatus = YearView['status']
export type CreateAcademicYearDto = components['schemas']['CreateAcademicYearDto']
export type UpdateAcademicYearDto = components['schemas']['UpdateAcademicYearDto']
export type CreateAcademicTermDto = components['schemas']['CreateAcademicTermDto']
export type UpdateAcademicTermDto = components['schemas']['UpdateAcademicTermDto']
export type CloseAcademicTermDto = components['schemas']['CloseAcademicTermDto']
export type ReopenAcademicTermDto = components['schemas']['ReopenAcademicTermDto']

export interface AcademicYearListQuery {
  page: number
  limit: number
  status?: YearStatus
}

export function createAcademicApi(api: AuthenticatedApi) {
  return {
    listYears(query: AcademicYearListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/academic-years', {
          params: { query },
          headers,
          signal,
        }),
      )
    },
    async activeYear(): Promise<YearView | null> {
      try {
        return await api.request(({ client, headers, signal }) =>
          client.GET('/academic-years/active', { headers, signal }),
        )
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 404) return null
        throw error
      }
    },
    getYear(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/academic-years/{id}', {
          params: { path: { id } },
          headers,
          signal,
        }),
      )
    },
    listTerms(yearId: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/academic-years/{yearId}/terms', {
          params: { path: { yearId } },
          headers,
          signal,
        }),
      )
    },
    createYear(body: CreateAcademicYearDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/admin/academic-years', {
          body,
          headers,
          signal,
        }),
      )
    },
    updateYear(id: string, body: UpdateAcademicYearDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/academic-years/{id}', {
          params: { path: { id } },
          body,
          headers,
          signal,
        }),
      )
    },
    activateYear(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/academic-years/{id}/activate', {
          params: { path: { id } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    closeYear(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/academic-years/{id}/close', {
          params: { path: { id } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    createTerm(yearId: string, body: CreateAcademicTermDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/admin/academic-years/{yearId}/terms', {
          params: { path: { yearId } },
          body,
          headers,
          signal,
        }),
      )
    },
    updateTerm(id: string, body: UpdateAcademicTermDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/academic-terms/{id}', {
          params: { path: { id } },
          body,
          headers,
          signal,
        }),
      )
    },
    closeTerm(id: string, body: CloseAcademicTermDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/academic-terms/{id}/close', {
          params: { path: { id } },
          body,
          headers,
          signal,
        }),
      )
    },
    reopenTerm(id: string, body: ReopenAcademicTermDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/academic-terms/{id}/reopen', {
          params: { path: { id } },
          body,
          headers,
          signal,
        }),
      )
    },
  }
}

export function useAcademicApi() {
  return createAcademicApi(useApi())
}
