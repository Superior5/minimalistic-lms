export function readConfig(value: string | undefined) {
  if (value === undefined) return { apiBaseUrl: undefined }

  const url = URL.parse(value)
  if (
    !url ||
    !/^https?:\/\/[^/\s]/i.test(value) ||
    /[\s\\]/.test(value) ||
    url.username ||
    url.password
  ) {
    throw new Error('VITE_API_BASE_URL должен быть абсолютным HTTP(S) URL без учётных данных.')
  }
  return { apiBaseUrl: value }
}
