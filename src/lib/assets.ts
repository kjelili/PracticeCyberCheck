import { PRODUCT_BY_ID } from '../data/lifecycle'

export interface Asset {
  id: string
  label: string // e.g. "Reception PC 1"
  product: string // product id, or 'other'
  otherName: string
  otherEnd: string // yyyy-mm-dd or ''
  esu: boolean
  owner: string
  qty: number
}

export type AssetStatus = 'unsupported' | 'esu' | 'soon' | 'ok' | 'unknown'
export const MAX_ASSETS = 300
const SOON_DAYS = 183

export const newAsset = (): Asset => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), label: '', product: '', otherName: '', otherEnd: '', esu: false, owner: '', qty: 1 })

const toUTC = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) }

export function endOf(a: Asset): string | null | undefined {
  if (a.product === 'other') return a.otherEnd || undefined
  const p = PRODUCT_BY_ID[a.product]
  return p ? p.end : undefined
}
export const nameOf = (a: Asset) => (a.product === 'other' ? a.otherName || 'Other software' : PRODUCT_BY_ID[a.product]?.name ?? '')

export function statusOf(a: Asset, today: string): { status: AssetStatus; days: number | null } {
  if (!a.product) return { status: 'unknown', days: null }
  const end = endOf(a)
  if (end === null) return { status: 'ok', days: null }
  if (end === undefined) return { status: 'unknown', days: null }
  const days = Math.round((toUTC(end) - toUTC(today)) / 86_400_000)
  if (days < 0) return { status: a.esu && PRODUCT_BY_ID[a.product]?.esu ? 'esu' : 'unsupported', days }
  if (days <= SOON_DAYS) return { status: 'soon', days }
  return { status: 'ok', days }
}

export function counts(list: Asset[], today: string) {
  const c: Record<AssetStatus, number> = { unsupported: 0, esu: 0, soon: 0, ok: 0, unknown: 0 }
  for (const a of list) c[statusOf(a, today).status] += Math.max(1, a.qty)
  return c
}

const ORDER: AssetStatus[] = ['unsupported', 'soon', 'esu', 'unknown', 'ok']
export const sortAssets = (list: Asset[], today: string) =>
  [...list].sort((x, y) => ORDER.indexOf(statusOf(x, today).status) - ORDER.indexOf(statusOf(y, today).status) || (endOf(x) ?? '9999').localeCompare(endOf(y) ?? '9999'))

const ISO = (v: unknown) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return ''
  const [y, m, d] = v.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? v : ''
}
export function sanitiseAssets(raw: unknown): Asset[] {
  if (!Array.isArray(raw)) return []
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
  return raw.slice(0, MAX_ASSETS).flatMap((r) => {
    if (!r || typeof r !== 'object') return []
    const o = r as Record<string, unknown>
    const id = s(o.id, 40)
    if (!/^[a-z0-9]{4,40}$/.test(id)) return []
    const product = s(o.product, 40)
    return [{ id, label: s(o.label, 80), product: product === 'other' || PRODUCT_BY_ID[product] ? product : '', otherName: s(o.otherName, 80), otherEnd: ISO(o.otherEnd), esu: o.esu === true, owner: s(o.owner, 80), qty: Math.min(999, Math.max(1, Math.floor(Number(o.qty) || 1))) }]
  })
}

const csvCell = (v: string | number) => {
  let t = String(v)
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}` // stop spreadsheet formula injection
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}
export const STATUS_LABEL: Record<AssetStatus, string> = { unsupported: 'Unsupported', esu: 'Extended updates (ESU)', soon: 'Support ends soon', ok: 'Supported', unknown: 'Unknown' }

export function toCsv(list: Asset[], today: string): string {
  const head = ['Device or item', 'Software', 'Quantity', 'Owner', 'Support ends', 'Status', 'Days left']
  const rows = sortAssets(list, today).map((a) => {
    const st = statusOf(a, today); const end = endOf(a)
    return [a.label, nameOf(a), a.qty, a.owner, end === null ? 'No fixed end' : end ?? '', STATUS_LABEL[st.status], st.days ?? '']
  })
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
