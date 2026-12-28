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

export interface SubjectListQuery {
  page: number
  limit: number
  search?: string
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
  }
}

export function useCoursesApi() {
  return createCoursesApi(useApi())
}
