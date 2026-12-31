import { isApiError } from '@/shared/api'
import type { ReadFile } from '../api/content'
export async function playback(id: string, read: ReadFile, signal: AbortSignal) {
  const sw = navigator.serviceWorker
  if (!sw) throw Error()
  const base = new URL(import.meta.env.BASE_URL, location.origin)
  await sw.register(new URL('lesson-media.js', base))
  await sw.ready
  if (!sw.controller)
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error()), 4000)
      sw.addEventListener(
        'controllerchange',
        () => {
          clearTimeout(timer)
          resolve()
        },
        { once: true, signal },
      )
    })
  signal.throwIfAborted()
  const url = new URL('__lesson_media__/' + crypto.randomUUID(), base).href
  sw.addEventListener(
    'message',
    async (event) => {
      if (
        event.source !== sw.controller ||
        event.data?.kind !== 'lesson-media' ||
        event.data.url !== url
      )
        return
      const port = event.ports[0]
      if (!port) return
      try {
        const response = await read(id, event.data.range ?? undefined)
        const headers = new Headers({
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        })
        for (const key of ['content-length', 'content-type', 'accept-ranges', 'content-range']) {
          const value = response.headers.get(key)
          if (value) headers.set(key, value)
        }
        const stream = response.body
        signal.throwIfAborted()
        port.postMessage(
          { status: response.status, headers: [...headers], stream },
          stream ? [stream] : [],
        )
      } catch (error) {
        port.postMessage({ status: isApiError(error) ? error.statusCode || 502 : 502 })
      } finally {
        port.close()
      }
    },
    { signal },
  )
  return url
}
export function embedUrl(value: string) {
  try {
    const u = new URL(value)
    if (u.protocol !== 'https:' || u.username || u.password) return
    if (
      ['youtube.com', 'www.youtube.com', 'youtu.be', 'www.youtube-nocookie.com'].includes(
        u.hostname,
      )
    ) {
      const id = u.searchParams.get('v') ?? u.pathname.split('/').pop()
      if (id && /^[\w-]{11}$/.test(id)) return 'https://www.youtube-nocookie.com/embed/' + id
    }
    if (['vimeo.com', 'player.vimeo.com'].includes(u.hostname) && /\/\d+$/.test(u.pathname))
      return 'https://player.vimeo.com/video/' + u.pathname.split('/').pop()
  } catch {
    return
  }
}
