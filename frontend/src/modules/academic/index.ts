export {
  createAcademicApi,
  useAcademicApi,
  type AcademicYearListQuery,
  type CloseAcademicTermDto,
  type CreateAcademicTermDto,
  type CreateAcademicYearDto,
  type ReopenAcademicTermDto,
  type TermView,
  type UpdateAcademicTermDto,
  type UpdateAcademicYearDto,
  type YearStatus,
  type YearView,
  type YearsPage,
} from './api/academicApi'
export { formatDate, formatDateTime, isIsoDate } from './model/dates'
export { academicErrorMessage, blockingOfferings, type BlockingOffering } from './model/errors'
export {
  academicQuery,
  ACADEMIC_YEAR_PAGE_SIZE,
  parseAcademicQuery,
  type AcademicListFilters,
} from './model/query'
export {
  offeringStatusLabel,
  yearStatusLabels,
  yearStatusTones,
  type BadgeTone,
} from './model/status'
export {
  validateTermForm,
  validateYearForm,
  type TermFormErrors,
  type TermFormFields,
  type TermFormPayload,
  type YearFormErrors,
  type YearFormFields,
  type YearFormPayload,
} from './model/validation'
export { default as AcademicWorkspace } from './ui/AcademicWorkspace.vue'
