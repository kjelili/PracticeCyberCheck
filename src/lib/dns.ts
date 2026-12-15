/**
 * Email-spoofing check for a practice's own domain, using public DNS-over-HTTPS (JSON API).
 * Only the domain name is sent, to Cloudflare's resolver (Google as fallback). No personal data.
 */

export type Level = 'good' | 'warn' | 'bad' | 'info'
export interface Finding { id: string; title: string; level: Level; detail: string; fix?: string; record?: string }
export interface DomainReport { domain: string; findings: Finding[]; dnssec: boolean; checkedAt: string }

const RESOLVERS = [
  (name: string, type: string) => `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
  (name: string, type: string) => `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
]

/** Accepts "https://www.example-surgery.nhs.uk/contact" etc. and returns "example-surgery.nhs.uk"-style host, or null. */
export function normaliseDomain(input: string): string | null {
  let s = input.trim().toLowerCase()
  if (!s) return null
  s = s.replace(/^[a-z]+:\/\//, '').replace(/^[^@/]*@/, '').split(/[/?#:]/)[0].replace(/\.$/, '')
  if (s.startsWith('www.')) s = s.slice(4)
  if (s.length > 253 || !/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(s)) return null
  return s
}

interface DohAnswer { name: string; type: number; data: string }
interface DohResponse { Status: number; AD?: boolean; Answer?: DohAnswer[] }

export async function query(name: string, type: 'TXT' | 'MX', fetcher: typeof fetch = fetch): Promise<DohResponse> {
  let lastErr: unknown
  for (const url of RESOLVERS) {
    try {
      const ctl = new AbortController()
      const t = setTimeout(() => ctl.abort(), 6000)
      const res = await fetcher(url(name, type), { headers: { accept: 'application/dns-json' }, signal: ctl.signal })
      clearTimeout(t)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const j = (await res.json()) as DohResponse
      if (typeof j?.Status !== 'number') throw new Error('Bad response')
      return j
    } catch (e) { lastErr = e }
  }
  throw lastErr instanceof Error ? lastErr : new Error('DNS lookup failed')
}

/** TXT data comes back as one or more quoted chunks: "v=spf1 ..." "more". */
export function txtValue(data: string): string {
  const parts = data.match(/"((?:[^"\\]|\\.)*)"/g)
  return parts ? parts.map((p) => p.slice(1, -1).replace(/\\"/g, '"')).join('') : data
}
const txts = (r: DohResponse, type = 16) => (r.Answer ?? []).filter((a) => a.type === type).map((a) => txtValue(a.data))

export function assessSpf(records: string[], sendsMail: boolean): Finding {
  const spf = records.filter((r) => /^v=spf1(\s|$)/i.test(r))
  const base = { id: 'spf', title: 'SPF (who may send email as you)' }
  if (spf.length === 0) return { ...base, level: 'bad', detail: 'No SPF record found.', fix: sendsMail ? 'Ask whoever runs your email to publish an SPF record listing your mail servers, ending in -all.' : 'This domain does not seem to send email: publish "v=spf1 -all" so no one can send as it.' }
  if (spf.length > 1) return { ...base, level: 'bad', record: spf.join(' | '), detail: 'More than one SPF record: receivers treat this as an error and ignore SPF.', fix: 'Merge them into a single SPF record.' }
  const r = spf[0]
  if (/[+?]all\b/i.test(r) || !/[-~]all\b/i.test(r)) return { ...base, level: 'bad', record: r, detail: 'The SPF record does not end with -all or ~all, so it does not stop spoofing.', fix: 'End the record with -all (strict) once you are sure all senders are listed.' }
  if (/~all\b/i.test(r)) return { ...base, level: 'warn', record: r, detail: 'SPF is present but ends in ~all (soft fail).', fix: 'Move to -all once DMARC reports confirm all legitimate senders are listed.' }
  return { ...base, level: 'good', record: r, detail: 'SPF is present and strict (-all).' }
}

export function assessDmarc(records: string[]): Finding {
  const d = records.filter((r) => /^v=DMARC1(\s*;|$)/i.test(r))
  const base = { id: 'dmarc', title: 'DMARC (what receivers do with fakes)' }
  if (d.length === 0) return { ...base, level: 'bad', detail: 'No DMARC record: anyone can send convincing fake emails from this domain to your patients and staff.', fix: 'Publish a DMARC record at _dmarc.<domain>, starting with p=none and a reporting address (rua), then move to p=quarantine and p=reject. The NCSC recommends reaching p=reject.' }
  if (d.length > 1) return { ...base, level: 'bad', record: d.join(' | '), detail: 'More than one DMARC record: receivers ignore DMARC entirely.', fix: 'Keep a single DMARC record.' }
  const r = d[0]
  const tag = (k: string) => r.match(new RegExp(`(?:^|;)\\s*${k}\\s*=\\s*([^;]+)`, 'i'))?.[1]?.trim().toLowerCase()
  const p = tag('p'), pct = Number(tag('pct') ?? '100'), rua = tag('rua')
  const noRua = rua ? '' : ' No reporting address (rua) is set, so you cannot see who is sending as you.'
  if (p === 'reject' && pct === 100) return { ...base, level: rua ? 'good' : 'warn', record: r, detail: `DMARC is set to reject fakes.${noRua}`, fix: rua ? undefined : 'Add rua=mailto:<address> to receive reports.' }
  if (p === 'quarantine' || (p === 'reject' && pct < 100)) return { ...base, level: 'warn', record: r, detail: `DMARC sends fakes to spam (or only applies to ${pct}% of mail).${noRua}`, fix: 'When reports show no legitimate mail failing, move to p=reject with pct=100.' }
  return { ...base, level: 'bad', record: r, detail: `DMARC is monitoring only (p=${p ?? 'missing'}), so fake emails are still delivered.${noRua}`, fix: 'Use the reports to fix legitimate senders, then move to p=quarantine and then p=reject.' }
}

export function assessMtaSts(records: string[], sendsMail: boolean): Finding {
  const ok = records.some((r) => /^v=STSv1\s*;/i.test(r))
  return ok
    ? { id: 'mtasts', title: 'MTA-STS (encrypted mail delivery)', level: 'good', detail: 'MTA-STS is published, so mail to you must use encryption.' }
    : { id: 'mtasts', title: 'MTA-STS (encrypted mail delivery)', level: sendsMail ? 'warn' : 'info', detail: sendsMail ? 'No MTA-STS record: mail to this domain can be downgraded to unencrypted delivery.' : 'Not needed if this domain does not receive email.', fix: sendsMail ? 'Ask your email provider to set up MTA-STS and TLS-RPT.' : undefined }
}

export async function checkDomain(domain: string, fetcher: typeof fetch = fetch, now = new Date()): Promise<DomainReport> {
  const [mx, root, dmarc, sts] = await Promise.all([
    query(domain, 'MX', fetcher), query(domain, 'TXT', fetcher), query(`_dmarc.${domain}`, 'TXT', fetcher), query(`_mta-sts.${domain}`, 'TXT', fetcher),
  ])
  if (root.Status === 3 && mx.Status === 3) throw new Error('That domain does not exist. Check the spelling.')
  const mxHosts = (mx.Answer ?? []).filter((a) => a.type === 15).map((a) => a.data.split(' ').pop()?.replace(/\.$/, '') ?? '')
  const nullMx = mxHosts.length === 1 && mxHosts[0] === ''
  const sendsMail = mxHosts.length > 0 && !nullMx
  const findings: Finding[] = [
    { id: 'mx', title: 'Email for this domain', level: 'info', detail: sendsMail ? `Mail is handled by ${mxHosts.slice(0, 3).join(', ')}${mxHosts.length > 3 ? ' and others' : ''}.` : 'This domain does not appear to receive email. It still needs SPF and DMARC so it cannot be spoofed.' },
    assessSpf(txts(root), sendsMail),
    assessDmarc(txts(dmarc)),
    assessMtaSts(txts(sts), sendsMail),
  ]
  return { domain, findings, dnssec: !!(root.AD && dmarc.AD), checkedAt: now.toISOString() }
}

export function overall(r: DomainReport): Level {
  const lv = r.findings.map((f) => f.level)
  return lv.includes('bad') ? 'bad' : lv.includes('warn') ? 'warn' : 'good'
}
