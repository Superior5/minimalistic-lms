// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { expect, vi, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { useDraft } from './draft'
import type { ContentApi, S } from '../api/content'
vi.mock('./recovery', () => ({ checkpoint: vi.fn(async () => {}), recover: vi.fn(async () => []) }))
const initial: S['DraftLesson'] = {
  id: 'lesson',
  revisionId: 'a',
  title: 'Первая',
  document: { schemaVersion: 1, blocks: [] },
  files: [],
}
function setup(save: ContentApi['save']) {
  let state!: ReturnType<typeof useDraft>
  const api = { save, draft: async () => ({ ...initial, revisionId: 'remote' }) }
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useDraft(api, initial, 'section', 'actor', vi.fn())
        return () => h('div')
      },
    }),
  )
  return { state, wrapper }
}
it('serializes overlapping changes and advances the acknowledged revision', async () => {
  let resolve!: (s: S['SectionOutline']) => void
  const deferred = new Promise<S['SectionOutline']>((r) => {
    resolve = r
  })
  const save = vi
    .fn<ContentApi['save']>()
    .mockReturnValueOnce(deferred)
    .mockResolvedValueOnce({ revisionId: 'c' } as S['SectionOutline'])
  const { state, wrapper } = setup(save)
  state.draft.value.title = 'Вторая'
  const first = state.flush()
  await flushPromises()
  state.draft.value.title = 'Третья'
  const second = state.flush()
  await nextTick()
  expect(save).toHaveBeenCalledTimes(1)
  resolve({ revisionId: 'b' } as S['SectionOutline'])
  await Promise.all([first, second])
  expect(save.mock.calls.map((c) => [c[2].expectedRevisionId, c[2].title])).toEqual([
    ['a', 'Вторая'],
    ['b', 'Третья'],
  ])
  expect(state.dirty.value).toBe(false)
  wrapper.unmount()
})
it('retains failed edits and requires an explicit decision after conflict', async () => {
  const save = vi.fn<ContentApi['save']>().mockRejectedValue(
    new ApiError({
      reason: 'http',
      statusCode: 409,
      code: 'SECTION_REVISION_CONFLICT',
      messages: [],
    }),
  )
  const { state, wrapper } = setup(save)
  state.draft.value.title = 'Мои правки'
  expect(await state.flush()).toBe(false)
  expect(state.draft.value.title).toBe('Мои правки')
  expect(state.conflict.value).toBe(true)
  await state.flush()
  expect(save).toHaveBeenCalledTimes(1)
  await state.reconcile(false)
  expect(state.draft.value.title).toBe(initial.title)
  expect(state.dirty.value).toBe(false)
  wrapper.unmount()
})
