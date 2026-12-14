import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS } from '../data/questions'
import { buildActionPlan, formatDate, pdfFileName } from './pdf'
import { compute } from './scoring'
import { emptyState } from './storage'

describe('pdf', () => {
  it('builds a multi-page action plan with every gap', () => {
    const s = emptyState(); s.meta.name = 'Riverside Surgery'; s.meta.date = '2026-12-10'
    for (const q of ALL_QUESTIONS) s.answers[q.id] = 'no'
    s.owners.ua3 = { who: 'Practice manager', due: 'Jan 2027' }
    const doc = buildActionPlan(s, compute(s.answers))
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(3)
    const bytes = doc.output('arraybuffer')
    expect(bytes.byteLength).toBeGreaterThan(5000)
  })
  it('handles an empty assessment', () => {
    const s = emptyState()
    expect(buildActionPlan(s, compute({})).getNumberOfPages()).toBe(2)
  })
  it('makes safe file names and readable dates', () => {
    const s = emptyState(); s.meta.name = '../Riverside & Co/'; s.meta.date = '2026-12-10'
    expect(pdfFileName(s)).toBe('action-plan-riverside-co-2026-12-10.pdf')
    expect(formatDate('2026-12-10')).toBe('10 December 2026')
  })
})

describe('pdf with evidence and progress', () => {
  it('adds an evidence register and progress summary', async () => {
    const { addSnapshot } = await import('./storage')
    let s = emptyState(); s.meta.date = '2026-12-14'
    for (const q of ALL_QUESTIONS) s.answers[q.id] = 'no'
    s = addSnapshot(s, 'Baseline').state
    for (const q of ALL_QUESTIONS.slice(0, 10)) s.answers[q.id] = 'yes'
    s.evidence.fw1 = 'Shared drive > IG > Firewall'
    const withBase = buildActionPlan(s, compute(s.answers), s.snapshots[0])
    const without = buildActionPlan({ ...s, answers: {} }, compute({}))
    expect(withBase.getNumberOfPages()).toBeGreaterThan(without.getNumberOfPages())
  })
})

describe('pdfSafe', () => {
  it('keeps Windows-1252 text and folds or replaces the rest', async () => {
    const { pdfSafe } = await import('./pdf')
    expect(pdfSafe('Café – “quoted” £5 · ±0')).toBe('Café – “quoted” £5 · ±0')
    expect(pdfSafe('−5')).toBe('-5')
    expect(pdfSafe('Łódź 診療所 🙂')).toBe('?ódz ??? ?')
  })
})
