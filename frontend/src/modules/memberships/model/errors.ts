import { ApiError } from '@/shared/api'

const conflictMessages: Record<string, string> = {
  GROUP_NOT_ACTIVE: 'Группа архивная: действие недоступно.',
  GROUP_ACADEMIC_YEAR_NOT_ACTIVE: 'Годовой состав неактивен: действие недоступно.',
  ACADEMIC_YEAR_CLOSED: 'Учебный год закрыт: действие недоступно.',
  STUDENT_ACCOUNT_UNAVAILABLE:
    'Аккаунт с таким email недоступен для выбранного режима зачисления. Проверьте режим и данные студента.',
  STUDENT_ACCOUNT_INACTIVE: 'Аккаунт студента заблокирован.',
  STUDENT_PROFILE_INVALID: 'Профиль студента заполнен неполно.',
  MEMBERSHIP_ALREADY_EXISTS: 'У студента уже есть активный период в этом годовом составе.',
  MEMBERSHIP_ALREADY_OPEN: 'Период уже открыт. Обновите список.',
  MEMBERSHIP_PERIOD_OVERLAP:
    'Период пересекается с другим периодом обучения в этом годовом составе.',
  MEMBERSHIP_TIME_CONFLICT:
    'Конфликт времени изменения периода. Обновите данные и повторите попытку.',
  MEMBERSHIP_ALREADY_CLOSED: 'Период уже закрыт. Обновите список.',
  MEMBERSHIP_NOT_CLOSED: 'Действие доступно только для закрытого периода.',
  INVALID_TRANSFER_TARGET: 'Нельзя перевести студента в ту же группу.',
  TRANSFER_ACADEMIC_YEAR_MISMATCH: 'Перевод возможен только между группами одного учебного года.',
  TRANSFER_TARGET_MEMBERSHIP_EXISTS: 'У студента уже есть активный период в целевой группе.',
  SOURCE_ACADEMIC_YEAR_NOT_CLOSED: 'Исходный учебный год ещё не закрыт.',
  INVALID_ROLLOVER_TARGET: 'Целевой годовой состав недоступен для этого перехода.',
  ROLLOVER_TARGET_NOT_AVAILABLE: 'Целевой годовой состав недоступен для перевода.',
  ROLLOVER_MEMBERSHIP_CONFLICT:
    'Часть выбранных периодов изменилась. Предпросмотр обновлён: проверьте выбор перед повтором.',
}

const notFoundMessages: Record<string, string> = {
  MEMBERSHIP_NOT_FOUND: 'Период обучения не найден.',
  STUDENT_NOT_FOUND: 'Студент не найден.',
  GROUP_NOT_FOUND: 'Группа не найдена.',
  GROUP_ACADEMIC_YEAR_NOT_FOUND: 'Годовой состав не найден.',
  ACADEMIC_YEAR_NOT_FOUND: 'Учебный год не найден.',
}

export function membershipErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
  if (error.reason === 'unconfigured') return 'Сервис недоступен: не настроен адрес API.'
  if (error.reason === 'network')
    return 'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'
  if (error.reason === 'aborted') return ''
  if (error.statusCode === 400) return error.messages.join(' ') || 'Проверьте введённые данные.'
  if (error.statusCode === 401) return 'Сессия истекла. Войдите снова.'
  if (error.statusCode === 403) {
    if (error.code === 'PASSWORD_CHANGE_REQUIRED') return 'Сначала смените временный пароль.'
    if (error.code === 'TEACHER_PROFILE_REQUIRED')
      return 'Для работы с зачислениями нужен профиль преподавателя.'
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
  if (error.statusCode === 429) return 'Слишком много попыток зачисления. Повторите чуть позже.'
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}
