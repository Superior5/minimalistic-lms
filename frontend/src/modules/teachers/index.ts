export {
  createTeachersApi,
  useTeachersApi,
  type CreateTeacherDto,
  type CreatedTeacher,
  type TeacherListQuery,
  type TeacherView,
  type TeachersPage,
  type TemporaryPassword,
  type UpdateTeacherDto,
} from './api/teachersApi'
export { teacherErrorMessage } from './model/errors'
export {
  parseTeacherQuery,
  teacherQuery,
  TEACHERS_PAGE_SIZE,
  type TeacherFormPayload,
  type TeacherListFilters,
} from './model/query'
export { default as TeachersWorkspace } from './ui/TeachersWorkspace.vue'
