import { ALL_QUESTIONS, type Answer } from '../data/questions'

export interface Owner { who: string; due: string }
export interface Meta { name: string; by: string; date: string }
export interface State {
  answers: Record<string, Answer>
  owners: Record<string, Owner>
  meta: Meta
}

export const STORAGE_KEY = 'practicesecure-check-v1'
export const FILE_APP_ID = 'practicesecure-check'
const ANSWERS = new Set<Answer>(['yes', 'partly', 'no', 'unsure', 'na'])
const VALID_IDS = new Set(ALL_QUESTIONS.map((q) => q.id))

export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const emptyState = (): State => ({ answers: {}, owners: {}, meta: { name: '', by: '', date: localDate() } })

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

/** Accepts untrusted input (localStorage or an uploaded file) and returns only well-formed, known fields. */
export function sanitise(raw: unknown): State {
  const out = emptyState()
  if (!raw || typeof raw !== 'object') return out
  const r = raw as Record<string, unknown>
  const answers = (r.answers && typeof r.answers === 'object' ? r.answers : {}) as Record<string, unknown>
  for (const [k, v] of Object.entries(answers)) {
    if (VALID_IDS.has(k) && ANSWERS.has(v as Answer)) out.answers[k] = v as Answer
  }
  const owners = (r.owners && typeof r.owners === 'object' ? r.owners : {}) as Record<string, unknown>
  for (const [k, v] of Object.entries(owners)) {
    if (!VALID_IDS.has(k) || !v || typeof v !== 'object') continue
    const o = v as Record<string, unknown>
    out.owners[k] = { who: str(o.who, 120), due: str(o.due, 60) }
  }
  const m = (r.meta && typeof r.meta === 'object' ? r.meta : {}) as Record<string, unknown>
  out.meta = {
    name: str(m.name, 200),
    by: str(m.by, 200),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(m.date ?? '')) ? String(m.date) : localDate(),
  }
  return out
}

export function loadState(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): State {
  try {
    const raw = storage?.getItem(STORAGE_KEY)
    return raw ? sanitise(JSON.parse(raw)) : emptyState()
  } catch {
    return emptyState()
  }
}

export function saveState(s: State, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(s)) } catch { /* storage full or blocked: app still works in memory */ }
}

export function toFile(s: State): string {
  return JSON.stringify({ app: FILE_APP_ID, version: 1, saved: new Date().toISOString(), data: s }, null, 2)
}

export function fromFile(text: string): State {
  const d = JSON.parse(text) as Record<string, unknown>
  if (!d || d.app !== FILE_APP_ID || !d.data) throw new Error('Not a PracticeSecure Check file')
  return sanitise(d.data)
}

function safeStorage(): Storage | undefined {
  try { return typeof window !== 'undefined' ? window.localStorage : undefined } catch { return undefined }
}
