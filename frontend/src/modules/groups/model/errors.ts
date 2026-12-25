import { ApiError } from '@/shared/api'

const conflictMessages: Record<string, string> = {
  GROUP_CODE_ALREADY_EXISTS: 'Группа с таким кодом уже существует.',
  GROUP_NOT_ACTIVE: 'Группа архивная: редактирование недоступно.',
  GROUP_ACADEMIC_YEAR_ALREADY_EXISTS: 'У группы уже есть годовой состав для этого учебного года.',
  GROUP_ACADEMIC_YEAR_NOT_ACTIVE: 'Годовой состав неактивен: изменение курса недоступно.',
  GROUP_ACADEMIC_YEAR_HAS_MEMBERSHIPS:
    'Курс нельзя изменить: в этом годовом составе уже есть записи студентов.',
  GROUP_ACADEMIC_YEAR_HAS_OPEN_MEMBERSHIPS:
    'Годовой состав нельзя архивировать: сначала закройте или переведите студентов с открытыми периодами.',
  ACADEMIC_YEAR_CLOSED: 'Учебный год закрыт: изменения недоступны.',
}

const notFoundMessages: Record<string, string> = {
  GROUP_NOT_FOUND: 'Группа не найдена.',
  GROUP_ACADEMIC_YEAR_NOT_FOUND: 'Годовой состав не найден.',
  ACADEMIC_YEAR_NOT_FOUND: 'Учебный год не найден.',
}

export function groupErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
  if (error.reason === 'unconfigured') return 'Сервис недоступен: не настроен адрес API.'
  if (error.reason === 'network')
    return 'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'
  if (error.reason === 'aborted') return ''
  if (error.code === 'GROUP_ADMISSION_CONFLICT')
    return 'Год поступления не может быть позже начала связанного учебного года.'
  if (error.statusCode === 400) return error.messages.join(' ') || 'Проверьте введённые данные.'
  if (error.statusCode === 401) return 'Сессия истекла. Войдите снова.'
  if (error.statusCode === 403) {
    if (error.code === 'PASSWORD_CHANGE_REQUIRED') return 'Сначала смените временный пароль.'
    if (error.code === 'TEACHER_PROFILE_REQUIRED')
      return 'Для работы с группами нужен профиль преподавателя.'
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
