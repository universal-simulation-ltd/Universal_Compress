import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/download', () => ({ saveBlob: vi.fn() }))

import { hasUnsaved, useCompressStore, type Item } from './compressStore'

const done = (id: string, more: Partial<Item> = {}): Item => ({
  id, file: new File(['aaaa'], `${id}.pdf`), kind: 'pdf', status: 'done', progress: 1,
  result: { blob: new Blob(['a']), name: `${id}.pdf` }, ...more,
})
const store = useCompressStore
const unsaved = () => hasUnsaved(store.getState())

describe('what leaving the page would lose', () => {
  beforeEach(() => store.setState({ items: [], running: false }))

  it('nothing: an empty list, files only waiting, and one that came back as it was', () => {
    expect(unsaved()).toBe(false)
    store.setState({ items: [done('a', { status: 'queued', result: undefined }), done('b', { keptOriginal: true })] })
    expect(unsaved()).toBe(false)
  })

  it('a run in progress, and a result until it is downloaded', async () => {
    store.setState({ running: true })
    expect(unsaved()).toBe(true)
    store.setState({ running: false, items: [done('a'), done('b')] })
    store.getState().downloadItem('a')
    expect(unsaved()).toBe(true)
    await store.getState().downloadAll()
    expect(unsaved()).toBe(false)
  })
})
