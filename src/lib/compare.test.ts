import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS } from '../data/questions'
import { DSPT_ITEMS_VERIFIED, EVIDENCE, dsptLabel, uncoveredMandatory } from '../data/evidence'
import { DSPT_BY_REF, DSPT_GP_ITEMS } from '../data/dsptItems'
import { compare, signed } from './compare'
import { addSnapshot, emptyState, fromFile, MAX_SNAPSHOTS, sanitise, toFile } from './storage'

describe('evidence guide', () => {
  it('covers every question with evidence guidance', () => {
    for (const q of ALL_QUESTIONS) {
      const g = EVIDENCE[q.id]
      expect(g, q.id).toBeDefined()
      expect(g.ev.length).toBeGreaterThan(30)
    }
    expect(Object.keys(EVIDENCE).sort()).toEqual(ALL_QUESTIONS.map((q) => q.id).sort())
  })
  it('only links to items in the official GP list', () => {
    for (const [id, g] of Object.entries(EVIDENCE)) for (const i of g.items) expect(DSPT_BY_REF[i], `${id} -> ${i}`).toBeDefined()
  })
  it('matches the official GP list size', () => {
    expect(DSPT_GP_ITEMS).toHaveLength(49)
    expect(DSPT_GP_ITEMS.filter((i) => i.mandatory)).toHaveLength(29)
  })
  it('labels items with their mandatory status', () => {
    expect(dsptLabel('d2a')).toBe('DSPT item 3.2.1 (mandatory)')
    expect(dsptLabel('ua3')).toBe('DSPT item 4.5.3 (mandatory)')
    expect(dsptLabel('fw1')).toBe('Cyber Essentials only (no direct DSPT item)')
    expect(dsptLabel('d3b')).toBe('DSPT items 7.1.2 (mandatory), 7.1.7')
  })
  it('lists mandatory items the check does not cover', () => {
    const refs = uncoveredMandatory().map((i) => i.ref)
    expect(refs).toContain('1.1.1')
    expect(refs).not.toContain('3.2.1')
    expect(refs.length).toBeGreaterThan(0)
    expect(DSPT_ITEMS_VERIFIED).toBe(true)
  })
})

describe('compare', () => {
  it('finds closed, new, improved, worse and unchanged gaps', () => {
    const before = { ua3: 'no', su2: 'partly', fw1: 'yes', d2a: 'unsure', sc1: 'no', mp2: 'partly' } as const
    const after = { ua3: 'yes', su2: 'no', fw1: 'no', d2a: 'partly', sc1: 'no', fw2: 'unsure', mp2: 'na' } as const
    const c = compare(before, after)
    expect(c.closed.map((x) => x.question.id).sort()).toEqual(['mp2', 'ua3'])
    expect(c.opened.map((x) => x.question.id).sort()).toEqual(['fw1', 'fw2'])
    expect(c.improved.map((x) => x.question.id)).toEqual(['d2a'])
    expect(c.worsened.map((x) => x.question.id)).toEqual(['su2'])
    expect(c.stillOpen.map((x) => x.question.id)).toEqual(['sc1'])
  })
  it('computes score deltas', () => {
    const all = (a: 'yes' | 'no') => Object.fromEntries(ALL_QUESTIONS.map((q) => [q.id, a]))
    const c = compare(all('no'), all('yes'))
    expect(c.delta.all).toBe(100)
    expect(c.delta.critical).toBeLessThan(0)
    expect(c.closed).toHaveLength(ALL_QUESTIONS.length)
  })
  it('returns null deltas when a side has no answers', () => {
    expect(compare({}, { fw1: 'yes' }).delta.all).toBeNull()
  })
  it('formats signed numbers', () => {
    expect(signed(5)).toBe('+5'); expect(signed(-3)).toBe('−3'); expect(signed(0)).toBe('±0'); expect(signed(null)).toBe('–')
  })
})

describe('snapshots and evidence storage', () => {
  it('adds snapshots and keeps only the last 12', () => {
    let s = emptyState(); s.answers.fw1 = 'yes'
    let dropped = null
    for (let i = 0; i < MAX_SNAPSHOTS + 2; i++) ({ state: s, dropped } = addSnapshot(s, `S${i}`, new Date(2026, 0, i + 1)))
    expect(s.snapshots).toHaveLength(MAX_SNAPSHOTS)
    expect(s.snapshots[0].label).toBe('S2')
    expect(dropped).not.toBeNull()
  })
  it('snapshot copies answers rather than sharing them', () => {
    const s = emptyState(); s.answers.fw1 = 'no'
    const { state } = addSnapshot(s, '')
    state.answers.fw1 = 'yes'
    expect(state.snapshots[0].answers.fw1).toBe('no')
  })
  it('sanitises evidence and snapshots from untrusted input', () => {
    const s = sanitise({
      evidence: { fw1: 'IG folder', bogus: 'x', fw2: '   ', fw3: 'y'.repeat(900) },
      snapshots: [
        { id: 'abc123', date: '2026-03-01', savedAt: '2026-03-01T10:00:00Z', label: 'Q1', answers: { fw1: 'no', evil: 'yes' } },
        { id: '../../x', date: '2026-03-01', answers: {} },
        { id: 'def456', date: 'yesterday', answers: {} },
      ],
    })
    expect(Object.keys(s.evidence)).toEqual(['fw1', 'fw3'])
    expect(s.evidence.fw3).toHaveLength(500)
    expect(s.snapshots).toHaveLength(1)
    expect(s.snapshots[0].answers).toEqual({ fw1: 'no' })
  })
  it('round-trips evidence and snapshots through a file, and still opens v1 files', () => {
    let s = emptyState(); s.answers.ua3 = 'partly'; s.evidence.ua3 = 'M365 admin screenshots'
    s = addSnapshot(s, 'Baseline', new Date(2026, 11, 14)).state
    expect(fromFile(toFile(s))).toEqual(s)
    const v1 = JSON.stringify({ app: 'practicesecure-check', version: 1, data: { answers: { fw1: 'yes' }, owners: {}, meta: { name: 'A', by: '', date: '2026-12-10' } } })
    const old = fromFile(v1)
    expect(old.answers.fw1).toBe('yes')
    expect(old.snapshots).toEqual([])
    expect(old.evidence).toEqual({})
  })
})
