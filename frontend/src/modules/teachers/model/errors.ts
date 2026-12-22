import { ApiError } from '@/shared/api'

export function teacherErrorMessage(error: unknown): string {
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
    return 'Недостаточно прав для выполнения действия.'
  }
  if (error.statusCode === 404) return 'Преподаватель не найден.'
  if (error.statusCode === 409) {
    return error.messages.join(' ') || 'Пользователь с таким email уже существует.'
  }
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}
