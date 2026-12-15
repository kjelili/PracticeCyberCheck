import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS, SECTIONS, TOTAL_QUESTIONS } from '../data/questions'
import { band, compute, pct, type Answers } from './scoring'

const all = (a: Answers[string]): Answers => Object.fromEntries(ALL_QUESTIONS.map((q) => [q.id, a]))

describe('question set', () => {
  it('has unique ids and 35 questions', () => {
    const ids = ALL_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(TOTAL_QUESTIONS).toBe(35)
  })
  it('flags the Danzell automatic-fail items as Priority 1', () => {
    for (const id of ['ua3', 'su2', 'su1', 'd2a']) expect(ALL_QUESTIONS.find((q) => q.id === id)?.w).toBe('critical')
  })
  it('every question has an action and a reference', () => {
    for (const q of ALL_QUESTIONS) { expect(q.a.length).toBeGreaterThan(20); expect(q.r).toMatch(/CE v3\.3|DSPT|NCSC/) }
  })
})

describe('compute', () => {
  it('returns nulls and no gaps with no answers', () => {
    const r = compute({})
    expect(r.answered).toBe(0)
    expect(pct(r.all)).toBeNull()
    expect(r.gaps).toHaveLength(0)
  })
  it('scores 100% and Ready when everything is yes', () => {
    const r = compute(all('yes'))
    expect(pct(r.all)).toBe(100)
    expect(band(pct(r.all), r.criticalGaps.all).key).toBe('ready')
  })
  it('scores 0% with every question as a gap when everything is no', () => {
    const r = compute(all('no'))
    expect(pct(r.all)).toBe(0)
    expect(r.gaps).toHaveLength(TOTAL_QUESTIONS)
  })
  it('treats "not sure" as a gap and N/A as excluded', () => {
    const r = compute({ fw1: 'unsure', fw2: 'na', fw4: 'yes' })
    expect(r.gaps.map((g) => g.question.id)).toEqual(['fw1'])
    expect(r.all.max).toBe(2 + 1) // fw1 high (2) + fw4 medium (1); fw2 excluded
    expect(pct(r.all)).toBe(33)
  })
  it('weights partly as half', () => {
    expect(pct(compute({ fw1: 'partly' }).all)).toBe(50)
  })
  it('one Priority 1 gap blocks readiness even with a high score', () => {
    const a = all('yes'); a.ua3 = 'partly'
    const r = compute(a)
    expect(pct(r.all)).toBeGreaterThan(95)
    expect(r.criticalGaps).toEqual({ all: 1, ce: 1, dspt: 0 })
    expect(band(pct(r.all), r.criticalGaps.all).key).toBe('blocked')
  })
  it('splits Cyber Essentials and DSPT scores', () => {
    const a: Answers = {}
    for (const s of SECTIONS) for (const q of s.qs) a[q.id] = s.fw === 'ce' ? 'yes' : 'no'
    const r = compute(a)
    expect(pct(r.ce)).toBe(100)
    expect(pct(r.dspt)).toBe(0)
  })
  it('orders gaps by priority, then outright gaps before partial', () => {
    const r = compute({ fw4: 'no', fw1: 'no', fw2: 'partly', ua3: 'no' })
    expect(r.gaps.map((g) => g.question.id)).toEqual(['ua3', 'fw2', 'fw1', 'fw4'])
  })
})

describe('band', () => {
  it.each([[null, 0, 'none'], [90, 0, 'ready'], [85, 0, 'ready'], [84, 0, 'nearly'], [60, 0, 'nearly'], [59, 0, 'gaps'], [100, 1, 'blocked']] as const)(
    'pct %s crit %s -> %s', (p, c, k) => expect(band(p, c).key).toBe(k))
})
