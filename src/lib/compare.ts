import { ALL_QUESTIONS, type Answer, type Question, type Section } from '../data/questions'
import { compute, pct, priorityOf, type Answers, type Priority, type Result } from './scoring'

export interface Change { question: Question; section: Section; before: Answer | undefined; after: Answer | undefined; priority: Priority }
export interface Comparison {
  before: Result
  after: Result
  delta: { all: number | null; ce: number | null; dspt: number | null; critical: number }
  closed: Change[] // was a gap, now Yes or N/A
  opened: Change[] // was Yes, N/A or unanswered, now a gap
  improved: Change[] // still a gap, but better (No/Not sure -> Partly)
  worsened: Change[] // still a gap, but worse (Partly -> No/Not sure)
  stillOpen: Change[] // same gap answer as before
}

const isGap = (a: Answer | undefined) => a === 'partly' || a === 'no' || a === 'unsure'
const rank = (a: Answer | undefined) => (a === 'partly' ? 1 : 0)
const diff = (a: number | null, b: number | null) => (a === null || b === null ? null : b - a)

export function compare(before: Answers, after: Answers): Comparison {
  const rb = compute(before)
  const ra = compute(after)
  const c: Comparison = {
    before: rb, after: ra,
    delta: { all: diff(pct(rb.all), pct(ra.all)), ce: diff(pct(rb.ce), pct(ra.ce)), dspt: diff(pct(rb.dspt), pct(ra.dspt)), critical: ra.criticalGaps.all - rb.criticalGaps.all },
    closed: [], opened: [], improved: [], worsened: [], stillOpen: [],
  }
  for (const q of ALL_QUESTIONS) {
    const b = before[q.id], a = after[q.id]
    const ch: Change = { question: q, section: q.section, before: b, after: a, priority: priorityOf(q.w) }
    if (isGap(b) && (a === 'yes' || a === 'na')) c.closed.push(ch)
    else if (!isGap(b) && isGap(a)) c.opened.push(ch)
    else if (isGap(b) && isGap(a)) {
      if (rank(a) > rank(b)) c.improved.push(ch)
      else if (rank(a) < rank(b)) c.worsened.push(ch)
      else c.stillOpen.push(ch)
    }
  }
  const byP = (x: Change, y: Change) => x.priority - y.priority
  for (const k of ['closed', 'opened', 'improved', 'worsened', 'stillOpen'] as const) c[k].sort(byP)
  return c
}

export const signed = (n: number | null) => (n === null ? '–' : n > 0 ? `+${n}` : n === 0 ? '±0' : `−${Math.abs(n)}`)
