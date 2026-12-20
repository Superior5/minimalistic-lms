import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { authErrorMessage, isIgnorableAuthError } from './errorText'

describe('auth error messages', () => {
  it('maps network, configuration and known HTTP cases without matching prose', () => {
    expect(authErrorMessage(new ApiError({ reason: 'unconfigured', messages: ['ignored'] }))).toBe(
      'Сервис недоступен: не настроен адрес API.',
    )
    expect(authErrorMessage(new ApiError({ reason: 'network', messages: ['fetch failed'] }))).toBe(
      'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.',
    )
    expect(
      authErrorMessage(
        new ApiError({ reason: 'http', statusCode: 401, messages: ['Unauthorized'] }),
        'login',
      ),
    ).toBe('Неверный email или пароль.')
    expect(
      authErrorMessage(
        new ApiError({
          reason: 'http',
          statusCode: 401,
          code: 'CURRENT_PASSWORD_INCORRECT',
          messages: ['Current password is incorrect'],
        }),
        'change-password',
      ),
    ).toBe('Неверный текущий пароль.')
    expect(
      authErrorMessage(
        new ApiError({ reason: 'http', statusCode: 401, messages: ['Unauthorized'] }),
        'change-password',
      ),
    ).toBe('Сессия истекла. Войдите снова.')
    expect(
      authErrorMessage(new ApiError({ reason: 'http', statusCode: 403, messages: ['Forbidden'] })),
    ).toBe('Недостаточно прав для выполнения действия.')
    expect(
      authErrorMessage(
        new ApiError({
          reason: 'http',
          statusCode: 403,
          code: 'PASSWORD_CHANGE_REQUIRED',
          messages: ['Forbidden'],
        }),
      ),
    ).toBe('Сначала смените временный пароль.')
    expect(
      authErrorMessage(
        new ApiError({
          reason: 'http',
          statusCode: 400,
          messages: ['email must be an email', 'password should not be empty'],
        }),
      ),
    ).toBe('email must be an email password should not be empty')
    expect(
      authErrorMessage(new ApiError({ reason: 'http', statusCode: 429, messages: ['Too many'] })),
    ).toBe('Слишком много попыток. Попробуйте позже.')
  })

  it('ignores aborted and session-expired failures after the session owner handled them', () => {
    expect(isIgnorableAuthError(new ApiError({ reason: 'aborted', messages: ['aborted'] }))).toBe(
      true,
    )
    expect(
      isIgnorableAuthError(
        new ApiError({
          reason: 'http',
          statusCode: 401,
          messages: ['Unauthorized'],
          sessionExpired: true,
        }),
      ),
    ).toBe(true)
    expect(isIgnorableAuthError(new ApiError({ reason: 'network', messages: ['offline'] }))).toBe(
      false,
    )
  })
})
