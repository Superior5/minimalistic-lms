import { useApi, isApiError, type components } from '@/shared/api'
export type S = components['schemas']
export type FileInfo = S['FileView']
export type ReadFile = (versionId: string, range?: string, download?: boolean) => Promise<Response>
export function problem(error: unknown) {
  if (!isApiError(error)) return 'Не удалось выполнить действие. Повторите попытку.'
  if (error.code === 'SECTION_REVISION_CONFLICT')
    return 'Раздел изменён в другой вкладке. Сверьте изменения перед сохранением.'
  if (error.code === 'COURSE_ARCHIVED') return 'Курс в архиве. Изменения недоступны.'
  if (error.statusCode === 413) return 'Превышен допустимый размер данных.'
  if (error.statusCode === 403 || error.statusCode === 404)
    return 'Материал закрыт или больше недоступен.'
  if (error.statusCode === 409) return 'Действие недоступно в текущем состоянии курса или потока.'
  if (error.statusCode === 400 || error.statusCode === 415)
    return 'Проверьте содержимое, формат и размер данных.'
  return 'Не удалось связаться с сервером. Проверьте подключение.'
}
export function useContent(courseId: string, enrollmentId: string) {
  const api = useApi()
  const course = { courseId },
    student = { enrollmentId }
  const lesson = (sectionId: string, lessonId: string) => ({ courseId, sectionId, lessonId })
  function reader(scope: 'course' | 'personal' | 'student' | 'lesson', lessonId = ''): ReadFile {
    return (versionId, range, download) =>
      api.request(async ({ client, headers, signal }) => {
        const options = {
          headers: { ...headers, ...(range ? { Range: range } : {}) },
          signal,
          parseAs: 'stream' as const,
          cache: 'no-store' as const,
        }
        const query = { disposition: download ? ('attachment' as const) : ('inline' as const) }
        const result =
          scope === 'personal'
            ? await client.GET('/teacher/files/versions/{versionId}', {
                ...options,
                params: { path: { versionId }, query },
              })
            : scope === 'student'
              ? await client.GET('/student/enrollments/{enrollmentId}/library/{versionId}', {
                  ...options,
                  params: { path: { enrollmentId, versionId }, query },
                })
              : scope === 'lesson'
                ? await client.GET(
                    '/student/enrollments/{enrollmentId}/lessons/{lessonId}/files/{versionId}',
                    { ...options, params: { path: { enrollmentId, lessonId, versionId }, query } },
                  )
                : await client.GET('/courses/{courseId}/library/{versionId}', {
                    ...options,
                    params: { path: { courseId, versionId }, query },
                  })
        return { ...result, data: result.response }
      })
  }
  return {
    reader,
    sections: () =>
      api.request(({ client, headers, signal }) =>
        client.GET('/courses/{courseId}/sections', { headers, signal, params: { path: course } }),
      ),
    create: (body: S['CreateSectionDto']) =>
      api.request(({ client, headers, signal }) =>
        client.POST('/courses/{courseId}/sections', {
          headers,
          signal,
          params: { path: course },
          body,
        }),
      ),
    edit: (sectionId: string, body: S['EditSectionDto']) =>
      api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/sections/{sectionId}', {
          headers,
          signal,
          params: { path: { courseId, sectionId } },
          body,
        }),
      ),
    append: (sectionId: string, title: string) =>
      api.request(({ client, headers, signal }) =>
        client.POST('/courses/{courseId}/sections/{sectionId}/lessons', {
          headers,
          signal,
          params: { path: { courseId, sectionId } },
          body: { title },
        }),
      ),
    remove: (sectionId: string, lessonId: string, expectedRevisionId: string) =>
      api.request(({ client, headers, signal }) =>
        client.POST('/courses/{courseId}/sections/{sectionId}/lessons/{lessonId}/remove', {
          headers,
          signal,
          params: { path: lesson(sectionId, lessonId) },
          body: { expectedRevisionId },
        }),
      ),
    draft: (sectionId: string, lessonId: string) =>
      api.request(({ client, headers, signal }) =>
        client.GET('/courses/{courseId}/sections/{sectionId}/lessons/{lessonId}', {
          headers,
          signal,
          params: { path: lesson(sectionId, lessonId) },
        }),
      ),
    save: (sectionId: string, lessonId: string, body: S['EditLessonDto']) =>
      api.request(({ client, headers, signal }) =>
        client.PATCH('/courses/{courseId}/sections/{sectionId}/lessons/{lessonId}', {
          headers,
          signal,
          params: { path: lesson(sectionId, lessonId) },
          body,
        }),
      ),
    publish: (sectionId: string, body: S['PublishSectionDto']) =>
      api.request(({ client, headers, signal }) =>
        client.POST('/courses/{courseId}/sections/{sectionId}/publications', {
          headers,
          signal,
          params: { path: { courseId, sectionId } },
          body,
        }),
      ),
    history: (sectionId: string) =>
      api.request(({ client, headers, signal }) =>
        client.GET('/courses/{courseId}/sections/{sectionId}/publications', {
          headers,
          signal,
          params: { path: { courseId, sectionId } },
        }),
      ),
    outline: () =>
      api.request(({ client, headers, signal }) =>
        client.GET('/student/enrollments/{enrollmentId}/outline', {
          headers,
          signal,
          params: { path: student },
        }),
      ),
    read: (lessonId: string) =>
      api.request(({ client, headers, signal }) =>
        client.GET('/student/enrollments/{enrollmentId}/lessons/{lessonId}', {
          headers,
          signal,
          params: { path: { enrollmentId, lessonId } },
        }),
      ),
    personal: (page: number) =>
      api.request(({ client, headers, signal }) =>
        client.GET('/teacher/files', { headers, signal, params: { query: { page, limit: 20 } } }),
      ),
    library: (page: number) =>
      api.request(({ client, headers, signal }) =>
        client.GET('/courses/{courseId}/library', {
          headers,
          signal,
          params: { path: course, query: { page, limit: 50 } },
        }),
      ),
    link: (versionId: string) =>
      api.request(({ client, headers, signal }) =>
        client.POST('/courses/{courseId}/library', {
          headers,
          signal,
          params: { path: course },
          body: { versionId },
        }),
      ),
    studentFiles: () =>
      api.request(({ client, headers, signal }) =>
        client.GET('/student/enrollments/{enrollmentId}/library', {
          headers,
          signal,
          params: { path: student },
        }),
      ),
    published: (offeringId: string) =>
      api.request(({ client, headers, signal }) =>
        client.GET('/courses/{courseId}/offerings/{offeringId}/library', {
          headers,
          signal,
          params: { path: { courseId, offeringId } },
        }),
      ),
    share: (offeringId: string, versionId: string, visible: boolean) =>
      api.request(({ client, headers, signal }) =>
        client.POST('/courses/{courseId}/offerings/{offeringId}/library', {
          headers,
          signal,
          params: { path: { courseId, offeringId } },
          body: { visible, versionId },
        }),
      ),
    upload: (file: File, fileId?: string) =>
      api.request(({ client, headers, signal }) => {
        // OpenAPI describes octet-stream as a binary string. Send the original File as the request body.
        const options = {
          headers: { ...headers, 'Content-Type': 'application/octet-stream' },
          signal,
          body: file.name,
          bodySerializer: () => file,
        }
        const query = { name: file.name }
        return fileId
          ? client.POST('/teacher/files/{fileId}/versions', {
              ...options,
              params: { path: { fileId }, query },
            })
          : client.POST('/teacher/files', { ...options, params: { query } })
      }),
  }
}
export type ContentApi = ReturnType<typeof useContent>
