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
