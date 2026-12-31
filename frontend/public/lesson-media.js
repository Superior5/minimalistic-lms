// Only the requesting page can resolve its short-lived playback handles.
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  const base = new URL('__lesson_media__/', self.registration.scope)
  if (!url.href.startsWith(base.href) || event.request.method !== 'GET') return
  event.respondWith(serve(event))
})
async function serve(event) {
  const page = event.clientId && (await self.clients.get(event.clientId))
  if (!page) return new Response(null, { status: 403 })
  const { port1, port2 } = new MessageChannel()
  const response = new Promise((resolve) => {
    const timer = setTimeout(() => {
      port1.close()
      resolve(new Response(null, { status: 504 }))
    }, 30000)
    port1.onmessage = ({ data }) => {
      clearTimeout(timer)
      port1.close()
      resolve(new Response(data.stream, { status: data.status, headers: data.headers }))
    }
  })
  page.postMessage(
    { kind: 'lesson-media', url: event.request.url, range: event.request.headers.get('range') },
    [port2],
  )
  return response
}
