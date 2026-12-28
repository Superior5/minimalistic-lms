export {
  createCoursesApi,
  useCoursesApi,
  type CourseListQuery,
  type CourseStatus,
  type CourseView,
  type CoursesPage,
  type CreateCourseDto,
  type CreateSubjectDto,
  type StudentCourseListQuery,
  type StudentCourseStatus,
  type StudentCourseView,
  type StudentCoursesPage,
  type SubjectListQuery,
  type SubjectView,
  type SubjectsPage,
  type UpdateCourseDto,
  type UpdateSubjectDto,
} from './api/coursesApi'
export { courseErrorMessage } from './model/errors'
export {
  courseArtworkName,
  courseColorOptions,
  courseColorValue,
  courseCoverLabel,
  courseCoverOptions,
} from './model/courseArtwork'
export { formatCredits, formatDate, formatDateTime } from './model/format'
export {
  courseListQuery,
  courseQuery,
  COURSES_PAGE_SIZE,
  parseCourseQuery,
  parseStudentCourseQuery,
  parseSubjectQuery,
  studentCourseListQuery,
  studentCourseQuery,
  STUDENT_COURSES_PAGE_SIZE,
  subjectListQuery,
  subjectQuery,
  SUBJECTS_PAGE_SIZE,
  type CourseListFilters,
  type StudentCourseListFilters,
  type SubjectListFilters,
} from './model/query'
export {
  assessmentTypeLabel,
  assessmentTypeLabels,
  courseStatusLabels,
  courseStatusTones,
  courseStatuses,
  studentCourseStatusLabels,
  studentCourseStatusTones,
  studentCourseStatuses,
  type AssessmentType,
} from './model/status'
export {
  courseFormPayload,
  subjectFormPayload,
  validateCourseForm,
  validateSubjectForm,
  type CourseFormErrors,
  type CourseFormFields,
  type CourseFormPayload,
  type SubjectFormErrors,
  type SubjectFormFields,
  type SubjectFormPayload,
} from './model/validation'
export { default as StudentCoursesWorkspace } from './ui/StudentCoursesWorkspace.vue'
export { default as SubjectsWorkspace } from './ui/SubjectsWorkspace.vue'
export { default as CoursesWorkspace } from './ui/CoursesWorkspace.vue'
