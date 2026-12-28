import { useApi, type AuthenticatedApi, type components } from '@/shared/api'

export type SubjectView = components['schemas']['SubjectView']
export type SubjectsPage = components['schemas']['SubjectsPage']
export type CreateSubjectDto = components['schemas']['CreateSubjectDto']
export type UpdateSubjectDto = components['schemas']['UpdateSubjectDto']
export type CourseView = components['schemas']['CourseView']
export type CourseStatus = CourseView['status']
export type CoursesPage = components['schemas']['CoursesPage']
export type CreateCourseDto = components['schemas']['CreateCourseDto']
export type UpdateCourseDto = components['schemas']['UpdateCourseDto']
export type StudentCourseView = components['schemas']['StudentCourseView']
export type StudentCourseStatus = StudentCourseView['status']
export type StudentCoursesPage = components['schemas']['StudentCoursesPage']
export type OfferingView = components['schemas']['OfferingView']
export type OfferingStatus = OfferingView['status']
export type OfferingsPage = components['schemas']['OfferingsPage']
export type CreateCourseOfferingDto = components['schemas']['CreateCourseOfferingDto']
export type UpdateCourseOfferingDto = components['schemas']['UpdateCourseOfferingDto']
export type YearView = components['schemas']['YearView']
export type TermView = components['schemas']['TermView']

export interface SubjectListQuery {
  page: number
  limit: number
  search?: string
}

export interface OfferingListQuery {
  page: number
  limit: number
  status?: OfferingStatus
  academicTermId?: string
}

export interface CourseListQuery {
  page: number
  limit: number
  search?: string
  status?: CourseStatus
  subjectId?: string
  ownerId?: string
}

export interface StudentCourseListQuery {
  page: number
  limit: number
  status?: StudentCourseStatus
}

export function createCoursesApi(api: AuthenticatedApi) {
  return {
    listSubjects(query: SubjectListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/admin/subjects', {
          params: { query },
          headers,
          signal,
        }),
      )
    },
    createSubject(body: CreateSubjectDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/admin/subjects', {
          body,
          headers,
          signal,
        }),
      )
    },
    updateSubject(id: string, body: UpdateSubjectDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/admin/subjects/{subjectId}', {
          params: { path: { subjectId: id } },
          body,
          headers,
          signal,
        }),
      )
    },
    async lookupSubjects(): Promise<SubjectView[]> {
      const subjects: SubjectView[] = []
      let page = 1
      let totalPages = 1
      do {
        const result = await api.request(({ client, headers, signal }) =>
          client.GET('/subjects', {
            params: { query: { page, limit: 100 } },
            headers,
            signal,
          }),
        )
        subjects.push(...result.items)
        totalPages = result.totalPages
        page++
      } while (page <= totalPages)
      return subjects
    },
    listCourses(query: CourseListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/courses', {
          params: { query },
          headers,
          signal,
        }),
      )
    },
    getCourse(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/courses/{courseId}', {
          params: { path: { courseId: id } },
          headers,
          signal,
        }),
      )
    },
    createCourse(body: CreateCourseDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/courses', {
          body,
          headers,
          signal,
        }),
      )
    },
    updateCourse(id: string, body: UpdateCourseDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}', {
          params: { path: { courseId: id } },
          body,
          headers,
          signal,
        }),
      )
    },
    activateCourse(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/activate', {
          params: { path: { courseId: id } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    archiveCourse(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/archive', {
          params: { path: { courseId: id } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    restoreCourse(id: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/restore', {
          params: { path: { courseId: id } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    listStudentCourses(query: StudentCourseListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/student/courses', {
          params: { query },
          headers,
          signal,
        }),
      )
    },
    listOfferings(courseId: string, query: OfferingListQuery) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/courses/{courseId}/offerings', {
          params: { path: { courseId }, query },
          headers,
          signal,
        }),
      )
    },
    getOffering(courseId: string, offeringId: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/courses/{courseId}/offerings/{offeringId}', {
          params: { path: { courseId, offeringId } },
          headers,
          signal,
        }),
      )
    },
    createOffering(courseId: string, body: CreateCourseOfferingDto) {
      return api.request(({ client, headers, signal }) =>
        client.POST('/courses/{courseId}/offerings', {
          params: { path: { courseId } },
          body,
          headers,
          signal,
        }),
      )
    },
    updateOffering(courseId: string, offeringId: string, body: UpdateCourseOfferingDto) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/offerings/{offeringId}', {
          params: { path: { courseId, offeringId } },
          body,
          headers,
          signal,
        }),
      )
    },
    activateOffering(courseId: string, offeringId: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/offerings/{offeringId}/activate', {
          params: { path: { courseId, offeringId } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    completeOffering(courseId: string, offeringId: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/offerings/{offeringId}/complete', {
          params: { path: { courseId, offeringId } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    archiveOffering(courseId: string, offeringId: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/offerings/{offeringId}/archive', {
          params: { path: { courseId, offeringId } },
          body: {},
          headers,
          signal,
        }),
      )
    },
    reopenOffering(courseId: string, offeringId: string) {
      return api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/offerings/{offeringId}/reopen', {
          params: { path: { courseId, offeringId } },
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
    academicTerms(yearId: string) {
      return api.request(({ client, headers, signal }) =>
        client.GET('/academic-years/{yearId}/terms', {
          params: { path: { yearId } },
          headers,
          signal,
        }),
      )
    },
  }
}

export function useCoursesApi() {
  return createCoursesApi(useApi())
}
