import { describe, expect, it } from 'vitest'
import { emptyState, fromFile, loadState, sanitise, saveState, toFile, STORAGE_KEY } from './storage'

describe('sanitise', () => {
  it('drops unknown question ids and invalid answers', () => {
    const s = sanitise({ answers: { fw1: 'yes', fw2: 'maybe', hack: 'yes', __proto__x: 'no' } })
    expect(s.answers).toEqual({ fw1: 'yes' })
  })
  it('truncates long text and rejects bad dates', () => {
    const s = sanitise({ owners: { fw1: { who: 'x'.repeat(500), due: 5 } }, meta: { name: 'A', date: '2026-13-99<script>' } })
    expect(s.owners.fw1.who).toHaveLength(120)
    expect(s.owners.fw1.due).toBe('')
    expect(s.meta.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(s.meta.date).not.toContain('script')
  })
  it('returns an empty state for junk', () => {
    expect(sanitise(null).answers).toEqual({})
    expect(sanitise('nope').answers).toEqual({})
  })
})

describe('files', () => {
  it('round-trips through a saved file', () => {
    const s = emptyState(); s.answers.fw1 = 'partly'; s.meta.name = 'Riverside Surgery'
    expect(fromFile(toFile(s))).toEqual(s)
  })
  it('rejects files from other apps', () => {
    expect(() => fromFile(JSON.stringify({ app: 'other', data: {} }))).toThrow()
    expect(() => fromFile('not json')).toThrow()
  })
})

describe('local storage', () => {
  it('survives storage that throws', () => {
    const bad = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('full') } }
    expect(loadState(bad).answers).toEqual({})
    expect(() => saveState(emptyState(), bad)).not.toThrow()
  })
  it('saves and loads', () => {
    const mem = new Map<string, string>()
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }
    const s = emptyState(); s.answers.sc2 = 'no'
    saveState(s, st)
    expect(mem.has(STORAGE_KEY)).toBe(true)
    expect(loadState(st).answers.sc2).toBe('no')
  })
})

describe('dates', () => {
  it('rejects impossible calendar dates', () => {
    expect(sanitise({ meta: { date: '2026-02-30' } }).meta.date).not.toBe('2026-02-30')
    expect(sanitise({ meta: { date: '2028-02-29' } }).meta.date).toBe('2028-02-29')
  })
})

