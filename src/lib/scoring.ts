import { SECTIONS, type Answer, type Framework, type Question, type Section, type Weight } from '../data/questions'

export const WEIGHT: Record<Weight, number> = { critical: 3, high: 2, medium: 1 }
const VALUE: Record<Exclude<Answer, 'na'>, number> = { yes: 1, partly: 0.5, no: 0, unsure: 0 }

export type Answers = Record<string, Answer>
export type Priority = 1 | 2 | 3

export interface Tally { got: number; max: number }
export interface SectionResult extends Tally { section: Section; gaps: number; answered: number }
export interface Gap { question: Question; section: Section; answer: Exclude<Answer, 'yes' | 'na'>; priority: Priority }
export interface Result {
  all: Tally
  ce: Tally
  dspt: Tally
  sections: SectionResult[]
  gaps: Gap[]
  answered: number
  criticalGaps: { all: number; ce: number; dspt: number }
}

export const priorityOf = (w: Weight): Priority => (w === 'critical' ? 1 : w === 'high' ? 2 : 3)

export function compute(answers: Answers, sections: Section[] = SECTIONS): Result {
  const res: Result = {
    all: { got: 0, max: 0 }, ce: { got: 0, max: 0 }, dspt: { got: 0, max: 0 },
    sections: [], gaps: [], answered: 0, criticalGaps: { all: 0, ce: 0, dspt: 0 },
  }
  for (const s of sections) {
    const sr: SectionResult = { section: s, got: 0, max: 0, gaps: 0, answered: 0 }
    for (const q of s.qs) {
      const a = answers[q.id]
      if (!a) continue
      res.answered++
      sr.answered++
      if (a === 'na') continue
      const w = WEIGHT[q.w]
      const v = VALUE[a] * w
      for (const t of [sr, res[s.fw], res.all]) { t.got += v; t.max += w }
      if (a !== 'yes') {
        const p = priorityOf(q.w)
        sr.gaps++
        if (p === 1) { res.criticalGaps.all++; res.criticalGaps[s.fw]++ }
        res.gaps.push({ question: q, section: s, answer: a, priority: p })
      }
    }
    res.sections.push(sr)
  }
  // Priority first; within a priority, outright gaps before partial ones; otherwise question order.
  res.gaps.sort((x, y) => x.priority - y.priority || Number(x.answer === 'partly') - Number(y.answer === 'partly'))
  return res
}

export const pct = (t: Tally): number | null => (t.max ? Math.round((t.got / t.max) * 100) : null)

export type BandKey = 'none' | 'blocked' | 'ready' | 'nearly' | 'gaps'
export interface Band { key: BandKey; label: string }

export function band(p: number | null, critical: number): Band {
  if (p === null) return { key: 'none', label: 'Not started' }
  if (critical > 0) return { key: 'blocked', label: 'Not ready: Priority 1 gaps' }
  if (p >= 85) return { key: 'ready', label: 'Ready' }
  if (p >= 60) return { key: 'nearly', label: 'Nearly there' }
  return { key: 'gaps', label: 'Significant gaps' }
}

export const frameworkName = (fw: Framework) => (fw === 'ce' ? 'Cyber Essentials' : 'DSPT')
export const ANSWER_LABEL: Record<Answer, string> = { yes: 'Yes', partly: 'Partly', no: 'No', unsure: 'Not sure', na: 'N/A' }
