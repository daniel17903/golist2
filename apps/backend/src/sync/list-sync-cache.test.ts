import { describe, expect, it, vi } from 'vitest'
import type { Item } from '@golist/shared/domain/types'
import { ListSyncCache } from './list-sync-cache.js'

const item = (id: string): Item => ({
  id,
  listId: 'list-1',
  name: id,
  iconName: 'other',
  category: 'other',
  deleted: false,
  createdAt: 1,
  updatedAt: 1,
})

describe('ListSyncCache', () => {
  it('serves the cached snapshot until invalidated', async () => {
    const cache = new ListSyncCache()
    const load = vi.fn(async () => [item('a')])

    await cache.getSnapshot('list-1', load)
    await cache.getSnapshot('list-1', load)
    expect(load).toHaveBeenCalledTimes(1)

    cache.invalidate('list-1')
    await cache.getSnapshot('list-1', load)
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('does not cache a snapshot loaded before a concurrent invalidate', async () => {
    const cache = new ListSyncCache()
    let resolveStale!: (items: Item[]) => void
    const stale = new Promise<Item[]>((resolve) => {
      resolveStale = resolve
    })

    // Socket A: cache miss, query starts and reads the old rows.
    const first = cache.getSnapshot('list-1', () => stale)
    // Socket B's write commits and invalidates while nothing is cached yet.
    cache.invalidate('list-1')
    resolveStale([item('old')])

    // The caller still gets what it loaded ...
    expect((await first).items.map((i) => i.id)).toEqual(['old'])

    // ... but the stale snapshot must not be served to later callers.
    const fresh = await cache.getSnapshot('list-1', async () => [item('old'), item('new')])
    expect(fresh.items.map((i) => i.id)).toEqual(['old', 'new'])
  })
})
