import { ApiError } from '@/shared/api'

export function isIgnorableAuthError(error: unknown): boolean {
  return error instanceof ApiError && (error.reason === 'aborted' || error.sessionExpired)
}

export function authErrorMessage(
  error: unknown,
  context: 'login' | 'change-password' = 'login',
): string {
  if (!(error instanceof ApiError)) return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
  if (error.reason === 'unconfigured') return 'Сервис недоступен: не настроен адрес API.'
  if (error.reason === 'network')
    return 'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'
  if (error.reason === 'aborted') return ''
  if (error.statusCode === 400) return error.messages.join(' ') || 'Проверьте введённые данные.'
  if (error.statusCode === 401) {
    if (context === 'login') return 'Неверный email или пароль.'
    return error.code === 'CURRENT_PASSWORD_INCORRECT'
      ? 'Неверный текущий пароль.'
      : 'Сессия истекла. Войдите снова.'
  }
  if (error.statusCode === 403) {
    return error.code === 'PASSWORD_CHANGE_REQUIRED'
      ? 'Сначала смените временный пароль.'
      : 'Недостаточно прав для выполнения действия.'
  }
  if (error.statusCode === 409) return error.messages.join(' ') || 'Действие недоступно.'
  if (error.statusCode === 429) return 'Слишком много попыток. Попробуйте позже.'
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}
