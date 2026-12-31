import { onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import { isApiError } from '@/shared/api'
import { problem, type S, type ContentApi } from '../api/content'
import { copy, issue, make, uuid, type Draft } from './document'
import { checkpoint, recover, type Checkpoint } from './recovery'
export function useDraft(
  api: Pick<ContentApi, 'draft' | 'save'>,
  initial: S['DraftLesson'],
  section: string,
  scope: string,
  saved: (s: S['SectionOutline']) => void,
) {
  const snapshot = (row: S['DraftLesson']): Draft =>
    copy({
      title: row.title,
      document:
        row.document.blocks.length === 0 && [1, 2].includes(row.document.schemaVersion)
          ? { schemaVersion: 2, blocks: [make('paragraph')] }
          : row.document,
    })
  const draft = ref<Draft>(snapshot(initial)),
    base = ref(initial.revisionId)
  const dirty = ref(false),
    saving = ref(false),
    error = ref(''),
    warning = ref(''),
    conflict = ref(false),
    remote = ref<S['DraftLesson']>()
  const copies = ref<[string, Checkpoint][]>([])
  const prefix = scope + '/' + section + '/' + initial.id + '/',
    key = prefix + uuid()
  let generation = 0,
    stopped = false,
    pending: Promise<boolean> | undefined,
    timer: ReturnType<typeof setTimeout> | undefined
  let previous = JSON.stringify(draft.value)
  const past = ref<string[]>([]),
    future = ref<string[]>([])
  let replay = false,
    last = 0
  function unavailable() {
    warning.value = 'Локальная копия недоступна. Сохраните урок перед выходом.'
  }
  async function record() {
    if (stopped) return
    await checkpoint(
      key,
      dirty.value
        ? { draft: copy(draft.value), revision: base.value, time: Date.now() }
        : undefined,
    ).catch(unavailable)
  }
  function queue() {
    clearTimeout(timer)
    if (!conflict.value && !stopped) timer = setTimeout(() => void flush(), 1100)
  }
  watch(
    draft,
    () => {
      const current = JSON.stringify(draft.value)
      if (previous === current) return
      if (!replay) {
        if (Date.now() - last > 450 || !past.value.length) past.value.push(previous)
        if (past.value.length > 30) past.value.shift()
        future.value = []
        last = Date.now()
      }
      previous = current
      replay = false
      dirty.value = true
      generation++
      void record()
      queue()
    },
    { deep: true },
  )
  function step(back: boolean) {
    const item = (back ? past : future).value.pop()
    if (!item) return
    ;(back ? future : past).value.push(previous)
    replay = true
    draft.value = JSON.parse(item)
    last = 0
  }
  async function refresh() {
    try {
      remote.value = await api.draft(section, initial.id)
    } catch (e) {
      error.value = problem(e)
    }
  }
  async function reconcile(keep: boolean) {
    if (!remote.value) return
    const latest = remote.value
    base.value = latest.revisionId
    if (!keep) {
      draft.value = snapshot(latest)
      await nextTick()
      dirty.value = false
      clearTimeout(timer)
      past.value = []
      future.value = []
    }
    conflict.value = false
    remote.value = undefined
    error.value = ''
    record()
    if (keep) await flush()
  }
  async function restore(entry: [string, Checkpoint], apply: boolean) {
    const [id, data] = entry
    if (apply) {
      conflict.value = base.value !== data.revision
      draft.value = copy(data.draft)
      await nextTick()
      if (conflict.value) {
        base.value = data.revision
        await record()
        await refresh()
      }
    }
    copies.value = copies.value.filter(([k]) => k !== id)
    if (apply && dirty.value) await record()
    if (!apply || !warning.value) void checkpoint(id).catch(unavailable)
  }
  async function drain() {
    saving.value = true
    try {
      while (dirty.value && !stopped) {
        const version = generation
        const body = { ...copy(draft.value), expectedRevisionId: base.value }
        error.value = issue(body) ?? ''
        if (error.value) return false
        const outline = await api.save(section, initial.id, body)
        if (stopped) return false
        base.value = outline.revisionId
        saved(outline)
        dirty.value = generation !== version
        record()
      }
      return !stopped
    } catch (e) {
      error.value = problem(e)
      if (isApiError(e) && e.code === 'SECTION_REVISION_CONFLICT') {
        conflict.value = true
        await refresh()
      }
      return false
    } finally {
      saving.value = false
    }
  }
  async function flush(): Promise<boolean> {
    await nextTick()
    clearTimeout(timer)
    if (conflict.value || stopped) return false
    if (!pending)
      pending = drain().finally(() => {
        pending = undefined
      })
    return pending
  }
  function revision(id: string) {
    if (!dirty.value) base.value = id
  }
  function unload(e: BeforeUnloadEvent) {
    if (dirty.value) {
      e.preventDefault()
      e.returnValue = true
    }
  }
  function shortcut(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      void flush()
    }
  }
  onMounted(() => {
    void recover(prefix)
      .then((rows) => {
        copies.value = rows.filter(([k]) => k !== key)
      })
      .catch(unavailable)
    window.addEventListener('beforeunload', unload)
    window.addEventListener('keydown', shortcut)
  })
  onBeforeUnmount(() => {
    stopped = true
    clearTimeout(timer)
    window.removeEventListener('beforeunload', unload)
    window.removeEventListener('keydown', shortcut)
  })
  return {
    draft,
    dirty,
    saving,
    error,
    warning,
    flush,
    conflict,
    remote,
    reconcile,
    refresh,
    restore,
    copies,
    past,
    future,
    step,
    revision,
  }
}
