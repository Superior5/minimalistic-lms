import { ApiError } from '@/shared/api'

const conflictMessages: Record<string, string> = {
  STUDENT_EMAIL_ALREADY_EXISTS: 'Пользователь с таким email уже существует.',
  STUDENT_PROFILE_INVALID: 'У профиля студента отсутствуют обязательные данные.',
}

export function studentErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
  if (error.reason === 'unconfigured') return 'Сервис недоступен: не настроен адрес API.'
  if (error.reason === 'network')
    return 'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'
  if (error.reason === 'aborted') return ''
  if (error.statusCode === 400) return error.messages.join(' ') || 'Проверьте введённые данные.'
  if (error.statusCode === 401) return 'Сессия истекла. Войдите снова.'
  if (error.statusCode === 403) {
    if (error.code === 'ADMIN_ACCOUNT_PROTECTED')
      return 'Учётная запись администратора защищена от этого действия.'
    if (error.code === 'PASSWORD_CHANGE_REQUIRED') return 'Сначала смените временный пароль.'
    if (error.code === 'TEACHER_PROFILE_REQUIRED') return 'Профиль преподавателя не заполнен.'
    return 'Недостаточно прав для выполнения действия.'
  }
  if (error.statusCode === 404) return 'Студент не найден.'
  if (error.statusCode === 409) {
    const message = error.code ? conflictMessages[error.code] : undefined
    if (message) return message
    return error.messages.join(' ') || 'Конфликт данных. Обновите страницу и повторите попытку.'
  }
  if (error.statusCode === 429) return 'Слишком много попыток. Повторите чуть позже.'
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}
