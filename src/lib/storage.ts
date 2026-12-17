import { ALL_QUESTIONS, QUESTION_SET, type Answer } from '../data/questions'
import { sanitiseAssets, type Asset } from './assets'

export interface Owner { who: string; due: string }
export interface Meta { name: string; by: string; date: string }
export interface Snapshot {
  id: string
  date: string // yyyy-mm-dd, the assessment date when saved
  savedAt: string // ISO timestamp
  label: string
  setVersion: string
  answers: Record<string, Answer>
}
export interface Drill {
  date: string
  facilitator: string
  attendees: string
  notes: Record<string, string>
  gaps: Record<string, true>
  actions: string
}
export interface State {
  answers: Record<string, Answer>
  owners: Record<string, Owner>
  evidence: Record<string, string>
  snapshots: Snapshot[]
  meta: Meta
  drill: Drill
  contacts: Record<string, string>
  domain: string
  assets: Asset[]
  onboarded: boolean // has seen the welcome screens
  itEmail: string // IT supplier's email, for "send to your IT supplier"
  lastSec: number // last section of the check visited (1-based), for "welcome back"
}

export const STORAGE_KEY = 'practicesecure-check-v1'
export const FILE_APP_ID = 'practicesecure-check'
export const MAX_SNAPSHOTS = 12
export const MAX_EVIDENCE = 500
const ANSWERS = new Set<Answer>(['yes', 'partly', 'no', 'unsure', 'na'])
const VALID_IDS = new Set(ALL_QUESTIONS.map((q) => q.id))
const ISO_DATE = { test: (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
} }

export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const emptyDrill = (): Drill => ({ date: localDate(), facilitator: '', attendees: '', notes: {}, gaps: {}, actions: '' })
export const emptyState = (): State => ({ answers: {}, owners: {}, evidence: {}, snapshots: [], meta: { name: '', by: '', date: localDate() }, drill: emptyDrill(), contacts: {}, domain: '', assets: [], onboarded: false, itEmail: '', lastSec: 0 })
const INJECT_IDS = new Set(['i1', 'i2', 'i3', 'i4', 'i5'])
const CONTACT_IDS = new Set(['lead', 'deputy', 'gpit', 'supplier', 'telephony', 'dpo', 'icb', 'lab', 'building', 'other'])

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

function answers(raw: unknown): Record<string, Answer> {
  const out: Record<string, Answer> = {}
  for (const [k, v] of Object.entries(obj(raw))) if (VALID_IDS.has(k) && ANSWERS.has(v as Answer)) out[k] = v as Answer
  return out
}

/** Accepts untrusted input (localStorage or an uploaded file) and returns only well-formed, known fields. */
export function sanitise(raw: unknown): State {
  const out = emptyState()
  const r = obj(raw)
  out.answers = answers(r.answers)
  for (const [k, v] of Object.entries(obj(r.owners))) {
    if (!VALID_IDS.has(k)) continue
    const o = obj(v)
    out.owners[k] = { who: str(o.who, 120), due: str(o.due, 60) }
  }
  for (const [k, v] of Object.entries(obj(r.evidence))) {
    const t = str(v, MAX_EVIDENCE)
    if (VALID_IDS.has(k) && t.trim()) out.evidence[k] = t
  }
  if (Array.isArray(r.snapshots)) {
    for (const s of r.snapshots) {
      const o = obj(s)
      const id = str(o.id, 40)
      const date = str(o.date, 10)
      if (!/^[a-z0-9]{4,40}$/.test(id) || !ISO_DATE.test(date)) continue
      out.snapshots.push({
        id, date,
        savedAt: Number.isNaN(Date.parse(str(o.savedAt, 40))) ? `${date}T12:00:00.000Z` : str(o.savedAt, 40),
        label: str(o.label, 80),
        setVersion: str(o.setVersion, 20) || QUESTION_SET.version,
        answers: answers(o.answers),
      })
    }
    out.snapshots.sort((a, b) => a.savedAt.localeCompare(b.savedAt))
    out.snapshots = out.snapshots.slice(-MAX_SNAPSHOTS)
  }
  const d = obj(r.drill)
  out.drill = { ...emptyDrill(), date: ISO_DATE.test(String(d.date ?? '')) ? String(d.date) : localDate(), facilitator: str(d.facilitator, 120), attendees: str(d.attendees, 600), actions: str(d.actions, 2000) }
  for (const [k, v] of Object.entries(obj(d.notes))) { const t = str(v, 1500); if (INJECT_IDS.has(k) && t.trim()) out.drill.notes[k] = t }
  for (const [k, v] of Object.entries(obj(d.gaps))) if (INJECT_IDS.has(k) && v) out.drill.gaps[k] = true
  for (const [k, v] of Object.entries(obj(r.contacts))) { const t = str(v, 160); if (CONTACT_IDS.has(k) && t.trim()) out.contacts[k] = t }
  out.domain = str(r.domain, 253)
  out.assets = sanitiseAssets(r.assets)
  out.onboarded = r.onboarded === true
  const em = str(r.itEmail, 120).trim()
  out.itEmail = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(em) ? em : ''
  const ls = Number(r.lastSec)
  out.lastSec = Number.isInteger(ls) && ls >= 1 && ls <= 20 ? ls : 0
  const m = obj(r.meta)
  out.meta = { name: str(m.name, 200), by: str(m.by, 200), date: ISO_DATE.test(String(m.date ?? '')) ? String(m.date) : localDate() }
  return out
}

/** Adds a snapshot of the current answers. Keeps at most MAX_SNAPSHOTS, dropping the oldest. */
export function addSnapshot(s: State, label: string, now = new Date()): { state: State; dropped: Snapshot | null } {
  const snap: Snapshot = {
    id: now.getTime().toString(36) + Math.random().toString(36).slice(2, 6),
    date: s.meta.date || localDate(now),
    savedAt: now.toISOString(),
    label: label.trim().slice(0, 80),
    setVersion: QUESTION_SET.version,
    answers: { ...s.answers },
  }
  const all = [...s.snapshots, snap]
  const dropped = all.length > MAX_SNAPSHOTS ? all[0] : null
  return { state: { ...s, snapshots: all.slice(-MAX_SNAPSHOTS) }, dropped }
}

export function loadState(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): State {
  try {
    const raw = storage?.getItem(STORAGE_KEY)
    return raw ? sanitise(JSON.parse(raw)) : emptyState()
  } catch {
    return emptyState()
  }
}

export function saveState(s: State, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): boolean {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(s)); return true } catch { return false }
}

export function toFile(s: State): string {
  return JSON.stringify({ app: FILE_APP_ID, version: 2, saved: new Date().toISOString(), data: s }, null, 2)
}

export function fromFile(text: string): State {
  const d = JSON.parse(text) as Record<string, unknown>
  if (!d || d.app !== FILE_APP_ID || !d.data) throw new Error('Not a PracticeSecure Check file')
  return sanitise(d.data)
}

function safeStorage(): Storage | undefined {
  try { return typeof window !== 'undefined' ? window.localStorage : undefined } catch { return undefined }
}
