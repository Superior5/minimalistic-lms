import { createStore, del, entries, set } from 'idb-keyval'
import type { Draft } from './document'
export type Checkpoint = { draft: Draft; revision: string; time: number }
let database: ReturnType<typeof createStore> | undefined
const store = () => (database ??= createStore('hikma-lessons', 'drafts'))
export async function checkpoint(key: string, value?: Checkpoint) {
  return value ? set(key, value, store()) : del(key, store())
}
export async function recover(prefix: string) {
  const all = await entries<string, Checkpoint>(store())
  return all.filter(([k]) => k.startsWith(prefix)).sort((a, b) => b[1].time - a[1].time)
}
export async function forgetDrafts(account: string) {
  for (const [key] of await recover(account + '/')) await checkpoint(key)
}
