import { ApiError } from '@/shared/api'

export interface BlockingOffering {
  id: string
  courseId: string
  title: string
  code: string | null
  status: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function blockingOfferings(error: unknown): readonly BlockingOffering[] {
  if (!(error instanceof ApiError) || !isRecord(error.details)) return []
  const raw = error.details.blockingOfferings
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    if (!isRecord(item)) return []
    if (typeof item.id !== 'string' || typeof item.courseId !== 'string') return []
    if (typeof item.title !== 'string' || typeof item.status !== 'string') return []
    return [
      {
        id: item.id,
        courseId: item.courseId,
        title: item.title,
        code: typeof item.code === 'string' ? item.code : null,
        status: item.status,
      },
    ]
  })
}

const conflictMessages: Record<string, string> = {
  ACADEMIC_YEAR_ALREADY_EXISTS: 'Учебный год с таким названием уже существует.',
  ACADEMIC_YEAR_DATE_OVERLAP: 'Даты учебного года пересекаются с другим учебным годом.',
  ACADEMIC_YEAR_CLOSED: 'Учебный год закрыт: изменения календаря недоступны.',
  ACADEMIC_YEAR_DATES_LOCKED: 'Даты активного учебного года изменить нельзя.',
  GROUP_ADMISSION_CONFLICT: 'Даты конфликтуют с годами поступления учебных групп.',
  ACTIVE_ACADEMIC_YEAR_EXISTS: 'Сначала закройте текущий активный учебный год.',
  INVALID_ACADEMIC_YEAR_STATUS_TRANSITION: 'Этот переход статуса учебного года недоступен.',
  ACADEMIC_YEAR_HAS_OFFERINGS:
    'Нельзя закрыть год, пока в нём есть черновики или активные предложения курсов.',
  ACADEMIC_TERM_HAS_OFFERINGS:
    'Нельзя закрыть семестр, пока в нём есть черновики или активные предложения курсов.',
  ACADEMIC_TERM_NUMBER_EXISTS: 'Семестр с таким номером уже существует.',
  ACADEMIC_TERM_DATE_OVERLAP: 'Даты семестра пересекаются с другим семестром этого года.',
  ACADEMIC_TERM_CLOSED: 'Семестр закрыт: его параметры изменить нельзя.',
  INVALID_ACADEMIC_TERM_STATUS_TRANSITION: 'Этот переход статуса семестра недоступен.',
}

export function academicErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
  if (error.reason === 'unconfigured') return 'Сервис недоступен: не настроен адрес API.'
  if (error.reason === 'network')
    return 'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'
  if (error.reason === 'aborted') return ''
  if (error.code === 'INVALID_DATE_RANGE') return 'Дата окончания должна быть позже даты начала.'
  if (error.code === 'ACADEMIC_TERM_OUTSIDE_YEAR')
    return 'Семестр должен быть внутри границ учебного года.'
  if (error.statusCode === 400) return error.messages.join(' ') || 'Проверьте введённые данные.'
  if (error.statusCode === 401) return 'Сессия истекла. Войдите снова.'
  if (error.statusCode === 403) {
    if (error.code === 'PASSWORD_CHANGE_REQUIRED') return 'Сначала смените временный пароль.'
    return 'Недостаточно прав для выполнения действия.'
  }
  if (error.statusCode === 404) {
    if (error.code === 'ACADEMIC_YEAR_NOT_FOUND') return 'Учебный год не найден.'
    if (error.code === 'ACADEMIC_TERM_NOT_FOUND') return 'Семестр не найден.'
    return 'Запись не найдена.'
  }
  if (error.statusCode === 409) {
    const message = error.code ? conflictMessages[error.code] : undefined
    if (message) return message
    return error.messages.join(' ') || 'Конфликт данных. Обновите страницу и повторите попытку.'
  }
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}
