import { ApiError } from '@/shared/api'

const conflictMessages: Record<string, string> = {
  SUBJECT_CODE_ALREADY_EXISTS: 'Предмет с таким кодом уже существует.',
  COURSE_HAS_OFFERINGS:
    'Курс нельзя архивировать: сначала архивируйте или завершите его черновые и активные офферинги.',
  COURSE_SUBJECT_LOCKED: 'Предмет нельзя изменить после создания первого офферинга.',
  COURSE_ARCHIVED: 'Курс в архиве и доступен только для просмотра.',
  INVALID_COURSE_STATUS_TRANSITION: 'Это действие недоступно для текущего статуса курса.',
  COURSE_OFFERING_CODE_ALREADY_EXISTS: 'Офферинг с таким кодом уже существует в этом семестре.',
  ACADEMIC_TERM_CLOSED: 'Семестр закрыт: изменения недоступны.',
  ACADEMIC_YEAR_CLOSED: 'Учебный год закрыт: изменения недоступны.',
  COURSE_NOT_ACTIVE: 'Курс должен быть активным для этого действия.',
  INVALID_COURSE_OFFERING_STATUS_TRANSITION:
    'Это действие недоступно для текущего статуса офферинга.',
  COURSE_OFFERING_ARCHIVED: 'Офферинг в архиве и доступен только для просмотра.',
  COURSE_OFFERING_NOT_ACTIVE: 'Офферинг должен быть активным для этого действия.',
  COURSE_OFFERING_NOT_OPEN: 'Офферинг не открыт для изменений.',
  GROUP_ACADEMIC_YEAR_MISMATCH: 'Группа относится к другому учебному году.',
  GROUP_NOT_ACTIVE: 'Группа архивная: назначение недоступно.',
  GROUP_ACADEMIC_YEAR_NOT_ACTIVE: 'Годовой состав группы неактивен.',
  COURSE_OFFERING_GROUP_ALREADY_ACTIVE: 'Эта группа уже назначена на офферинг.',
  COURSE_OFFERING_GROUP_HAS_HISTORY: 'Ссылку нельзя удалить: по ней уже есть история зачислений.',
  COURSE_ENROLLMENT_ALREADY_ACTIVE: 'У студента уже есть активное зачисление на офферинг.',
  INVALID_COURSE_ENROLLMENT_STATUS_TRANSITION:
    'Это действие недоступно для текущего статуса зачисления.',
  ENROLLMENT_OVERRIDE_NOT_FOUND: 'Ручное решение уже отсутствует.',
  ENROLLMENT_SYNC_CONFLICT:
    'Данные изменились во время синхронизации. Обновите предпросмотр и подтвердите изменения снова.',
  STUDENT_ACCOUNT_UNAVAILABLE: 'Учётная запись студента недоступна.',
}

const notFoundMessages: Record<string, string> = {
  SUBJECT_NOT_FOUND: 'Предмет не найден.',
  COURSE_NOT_FOUND: 'Курс не найден.',
  COURSE_OFFERING_NOT_FOUND: 'Офферинг не найден.',
  COURSE_ENROLLMENT_NOT_FOUND: 'Зачисление не найдено.',
  GROUP_NOT_FOUND: 'Группа не найдена.',
  GROUP_ACADEMIC_YEAR_NOT_FOUND: 'Годовой состав группы не найден.',
  STUDENT_NOT_FOUND: 'Студент не найден.',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export interface EnrollmentSyncConflict {
  studentId: string
  requestedAction: string
  proposedAction: string | null
  reason: string
}

export function enrollmentSyncConflicts(error: unknown): readonly EnrollmentSyncConflict[] {
  if (!(error instanceof ApiError) || !isRecord(error.details)) return []
  const raw = error.details.conflicts
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    if (!isRecord(item) || typeof item.studentId !== 'string') return []
    if (typeof item.requestedAction !== 'string' || typeof item.reason !== 'string') return []
    return [
      {
        studentId: item.studentId,
        requestedAction: item.requestedAction,
        proposedAction: typeof item.proposedAction === 'string' ? item.proposedAction : null,
        reason: item.reason,
      },
    ]
  })
}

const syncConflictReasonMessages: Record<string, string> = {
  NOT_IN_DIFF: 'Студент больше не входит в предпросмотр синхронизации.',
  STUDENT_ACCOUNT_INACTIVE: 'Учётная запись студента неактивна.',
  STUDENT_ACCOUNT_UNAVAILABLE: 'Учётная запись студента недоступна.',
  STUDENT_PROFILE_INVALID: 'Профиль студента заполнен некорректно.',
  COURSE_ENROLLMENT_ALREADY_ACTIVE: 'Зачисление уже активно.',
  MANUAL_OVERRIDE: 'Действие перекрыто ручным решением.',
}

export function syncConflictReasonLabel(reason: string): string {
  return syncConflictReasonMessages[reason] ?? 'Предпросмотр изменился.'
}

export function courseErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
  if (error.reason === 'unconfigured') return 'Сервис недоступен: не настроен адрес API.'
  if (error.reason === 'network')
    return 'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'
  if (error.reason === 'aborted') return ''
  if (error.statusCode === 400) return error.messages.join(' ') || 'Проверьте введённые данные.'
  if (error.statusCode === 401) return 'Сессия истекла. Войдите снова.'
  if (error.statusCode === 403) {
    if (error.code === 'PASSWORD_CHANGE_REQUIRED') return 'Сначала смените временный пароль.'
    if (error.code === 'TEACHER_ROLE_REQUIRED')
      return 'Создавать курсы может только преподаватель. Администратор управляет существующими курсами.'
    return 'Недостаточно прав для выполнения действия.'
  }
  if (error.statusCode === 404) {
    const message = error.code ? notFoundMessages[error.code] : undefined
    return message ?? 'Запись не найдена.'
  }
  if (error.statusCode === 409) {
    const message = error.code ? conflictMessages[error.code] : undefined
    if (message) return message
    return error.messages.join(' ') || 'Конфликт данных. Обновите страницу и повторите попытку.'
  }
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}
