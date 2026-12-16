/**
 * Reads DMARC aggregate (RUA) reports entirely in the browser: .zip, .gz/.xml.gz or .xml.
 * Nothing is uploaded. Size limits guard against huge or malicious archives.
 */
import { gunzipSync, unzipSync } from 'fflate'

export const LIMITS = { fileBytes: 10 * 1024 * 1024, unzippedBytes: 50 * 1024 * 1024, reports: 200 }

export interface ReportRow { ip: string; count: number; pass: boolean; disposition: string; headerFrom: string; dkim: string; spf: string }
export interface ParsedReport { org: string; id: string; begin: number; end: number; domain: string; policy: string; rows: ReportRow[] }
export interface Source { ip: string; total: number; passed: number; failed: number; headerFrom: string[]; reporters: string[]; dispositions: string[] }
export interface Summary {
  reports: number
  domains: string[]
  policy: string
  reporters: string[]
  from: number
  to: number
  total: number
  passed: number
  sources: Source[]
  verdict: 'none' | 'ready' | 'review' | 'early'
  days: number
  failShare: number
}

/** Namespace-agnostic helpers: Microsoft reports use a default XML namespace, Google's don't. */
const kids = (el: Element | null | undefined, name: string) => (el ? Array.from(el.children).filter((c) => c.localName === name) : [])
const child = (el: Element | null | undefined, ...path: string[]): Element | null => {
  let cur: Element | null | undefined = el
  for (const p of path) cur = kids(cur, p)[0]
  return cur ?? null
}
const text = (el: Element | null | undefined, ...path: string[]) => child(el, ...path)?.textContent?.trim() ?? ''

/** Parses one aggregate report XML. Throws if it isn't a DMARC aggregate report. */
export function parseReportXml(xml: string, parser: DOMParser = new DOMParser()): ParsedReport {
  const doc = parser.parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Not valid XML')
  const fb = doc.documentElement
  if (!fb || fb.localName !== 'feedback' || !kids(fb, 'record').length) throw new Error('Not a DMARC aggregate report')
  const meta = child(fb, 'report_metadata')
  const pol = child(fb, 'policy_published')
  const rows: ReportRow[] = []
  for (const r of kids(fb, 'record')) {
    const row = child(r, 'row')
    const pe = child(row, 'policy_evaluated')
    const dkim = text(pe, 'dkim').toLowerCase(), spf = text(pe, 'spf').toLowerCase()
    const count = Number.parseInt(text(row, 'count'), 10)
    const ip = text(row, 'source_ip')
    if (!ip || !Number.isFinite(count) || count < 0) continue
    rows.push({ ip, count, pass: dkim === 'pass' || spf === 'pass', disposition: text(pe, 'disposition').toLowerCase() || 'none', headerFrom: text(r, 'identifiers', 'header_from').toLowerCase(), dkim, spf })
  }
  return {
    org: text(meta, 'org_name') || 'Unknown reporter', id: text(meta, 'report_id'),
    begin: Number(text(meta, 'date_range', 'begin')) * 1000 || 0, end: Number(text(meta, 'date_range', 'end')) * 1000 || 0,
    domain: text(pol, 'domain').toLowerCase(), policy: text(pol, 'p').toLowerCase(), rows,
  }
}

/** Unpacks a dropped file into XML strings. */
export function extractXml(name: string, bytes: Uint8Array): string[] {
  if (bytes.byteLength > LIMITS.fileBytes) throw new Error(`${name} is larger than 10 MB`)
  const dec = new TextDecoder()
  const lower = name.toLowerCase()
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b
  const isGz = bytes[0] === 0x1f && bytes[1] === 0x8b
  if (isZip || lower.endsWith('.zip')) {
    let total = 0
    const files = unzipSync(bytes, {
      filter: (f) => {
        if (!f.name.toLowerCase().endsWith('.xml')) return false
        total += f.originalSize
        if (total > LIMITS.unzippedBytes) throw new Error(`${name} unpacks to more than 50 MB`)
        return true
      },
    })
    return Object.values(files).map((b) => dec.decode(b))
  }
  if (isGz || lower.endsWith('.gz')) {
    const out = gunzipSync(bytes)
    if (out.byteLength > LIMITS.unzippedBytes) throw new Error(`${name} unpacks to more than 50 MB`)
    return [dec.decode(out)]
  }
  return [dec.decode(bytes)]
}

export function summarise(reports: ParsedReport[]): Summary {
  const by = new Map<string, Source>()
  let total = 0, passed = 0, from = Infinity, to = 0
  for (const rep of reports) {
    if (rep.begin) from = Math.min(from, rep.begin)
    if (rep.end) to = Math.max(to, rep.end)
    for (const r of rep.rows) {
      const s = by.get(r.ip) ?? { ip: r.ip, total: 0, passed: 0, failed: 0, headerFrom: [], reporters: [], dispositions: [] }
      s.total += r.count
      if (r.pass) s.passed += r.count; else s.failed += r.count
      if (r.headerFrom && !s.headerFrom.includes(r.headerFrom)) s.headerFrom.push(r.headerFrom)
      if (!s.reporters.includes(rep.org)) s.reporters.push(rep.org)
      if (!s.dispositions.includes(r.disposition)) s.dispositions.push(r.disposition)
      by.set(r.ip, s)
      total += r.count
      if (r.pass) passed += r.count
    }
  }
  const sources = [...by.values()].sort((a, b) => b.failed - a.failed || b.total - a.total)
  const failShare = total ? (total - passed) / total : 0
  const days = Number.isFinite(from) && to > from ? Math.round((to - from) / 86_400_000) : 0
  const latest = [...reports].sort((a, b) => b.end - a.end)[0]
  return {
    reports: reports.length,
    domains: [...new Set(reports.map((r) => r.domain).filter(Boolean))],
    policy: latest?.policy ?? '',
    reporters: [...new Set(reports.map((r) => r.org))],
    from: Number.isFinite(from) ? from : 0, to,
    total, passed, sources,
    days,
    verdict: total === 0 ? 'none' : failShare >= 0.02 ? 'review' : days < MIN_DAYS ? 'early' : 'ready',
    failShare,
  }
}

/** Collect at least two weeks of reports before tightening, so weekly senders (newsletters, payroll) show up. */
export const MIN_DAYS = 14

export function nextPolicy(policy: string): string {
  return policy === 'quarantine' ? 'p=reject' : policy === 'reject' ? 'no change: you are at the final step' : 'p=quarantine'
}

/** Reverse-DNS name for an IPv4 sender, via DNS-over-HTTPS (optional, user-triggered). */
export async function ptrName(ip: string, fetcher: typeof fetch = fetch): Promise<string> {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return ''
  const name = `${ip.split('.').reverse().join('.')}.in-addr.arpa`
  try {
    const res = await fetcher(`https://cloudflare-dns.com/dns-query?name=${name}&type=PTR`, { headers: { accept: 'application/dns-json' } })
    const j = (await res.json()) as { Answer?: { type: number; data: string }[] }
    return j.Answer?.find((a) => a.type === 12)?.data.replace(/\.$/, '') ?? ''
  } catch { return '' }
}
