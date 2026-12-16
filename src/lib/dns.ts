/**
 * Email-spoofing check for a practice's own domain, using public DNS-over-HTTPS (JSON API).
 * Only the domain name is sent, to Cloudflare's resolver (Google as fallback). No personal data.
 */

export type Level = 'good' | 'warn' | 'bad' | 'info'
export interface Finding { id: string; title: string; level: Level; detail: string; fix?: string; record?: string; stage?: 0 | 1 | 2 | 3 }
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

const SMART = /[\u2018\u2019\u201c\u201d]/

/** Mistakes people make when typing records into a DNS control panel. Checked before grading. */
export function findMistakes(root: string[], dmarc: string[], domain: string): Finding[] {
  const out: Finding[] = []
  const rootDmarc = root.filter((r) => /^v\s*=\s*dmarc1/i.test(r))
  if (rootDmarc.length) out.push({ id: 'misplaced-dmarc', title: 'DMARC record on the wrong name', level: 'bad', record: rootDmarc[0], detail: `A DMARC value is on the main domain (${domain}) instead of _dmarc.${domain}. Receivers ignore it there, and it may have replaced your SPF record.`, fix: `Move it: put this value on a TXT record named _dmarc.${domain}, and make sure the TXT record on ${domain} itself holds your SPF (starting v=spf1).` })
  const dmarcSpf = dmarc.filter((r) => /^v\s*=\s*spf1/i.test(r))
  if (dmarcSpf.length) out.push({ id: 'misplaced-spf', title: 'SPF record on the wrong name', level: 'bad', record: dmarcSpf[0], detail: `An SPF value is on _dmarc.${domain}. SPF only works on ${domain} itself.`, fix: `Move it to a TXT record named ${domain}.` })
  for (const r of [...root, ...dmarc]) {
    if (SMART.test(r)) { out.push({ id: 'smart-quotes', title: 'Curly quotes in a record', level: 'bad', record: r, detail: 'This record contains curly quotes (‘ ’ “ ”), usually from copying out of Word or an email. They break the record.', fix: 'Retype the value using plain keyboard quotes, or none at all.' }); break }
  }
  const nearSpf = root.filter((r) => /^v\s*=\s*spf\s*1|^v=spf(?!1)|^spf1|^v:spf1/i.test(r) && !/^v=spf1(\s|$)/i.test(r))
  if (nearSpf.length) out.push({ id: 'spf-typo', title: 'SPF record has a typo', level: 'bad', record: nearSpf[0], detail: 'This looks like an SPF record, but it does not start exactly with v=spf1, so it is ignored.', fix: 'Start the value with v=spf1 followed by a space (no spaces inside v=spf1).' })
  const nearDmarc = dmarc.filter((r) => /dmarc/i.test(r) && !/^v=DMARC1(\s*;|$)/i.test(r))
  if (nearDmarc.length) out.push({ id: 'dmarc-typo', title: 'DMARC record has a typo', level: 'bad', record: nearDmarc[0], detail: 'This looks like a DMARC record, but it does not start exactly with v=DMARC1;, so it is ignored.', fix: 'Start the value with v=DMARC1; then p=none (or quarantine or reject).' })
  for (const r of dmarc.filter((x) => /^v=DMARC1/i.test(x))) {
    if (/\b(p|rua|ruf|pct|sp)\s*=[^;]*\s(p|rua|ruf|pct|sp)\s*=/i.test(r)) { out.push({ id: 'dmarc-semicolons', title: 'DMARC tags not separated', level: 'bad', record: r, detail: 'Two DMARC settings run together without a semicolon, so receivers cannot read them.', fix: 'Separate every setting with a semicolon, for example: v=DMARC1; p=none; rua=mailto:dmarc@example.com' }); break }
    const rua = r.match(/(?:^|;)\s*rua\s*=\s*([^;]+)/i)?.[1]?.trim()
    if (rua && !rua.split(',').every((u) => /^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(u.trim()))) { out.push({ id: 'rua-format', title: 'DMARC reporting address is malformed', level: 'warn', record: r, detail: `The reporting address "${rua}" is not in the form mailto:name@domain, so no reports will arrive.`, fix: 'Use rua=mailto:dmarc@yourdomain (with "mailto:" and no spaces).' }) }
    else if (rua) {
      const external = rua.split(',').map((u) => u.trim().replace(/^mailto:/i, '').split('@')[1]?.toLowerCase()).filter((h) => h && h !== domain && !h.endsWith(`.${domain}`))
      if (external.length) out.push({ id: 'rua-external', title: 'Reports go to another domain', level: 'info', detail: `Reports are sent to ${external.join(', ')}. Many providers only send reports to another domain if that domain authorises it, so some reports may never arrive.`, fix: `Use an address on ${domain}, or a DMARC reporting service that sets up the authorisation for you.` })
    }
  }
  return out
}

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
  if (p === 'reject' && pct === 100) return { ...base, stage: 3, level: rua ? 'good' : 'warn', record: r, detail: `Step 3 of 3 complete: DMARC rejects fakes.${noRua}`, fix: rua ? undefined : 'Add rua=mailto:<address> so you keep seeing who sends as you.' }
  if (p === 'quarantine' || (p === 'reject' && pct < 100)) return { ...base, stage: 2, level: 'warn', record: r, detail: `Step 2 of 3: fakes go to spam${pct < 100 ? `, but only for ${pct}% of mail` : ''}.${noRua}`, fix: 'When reports show no legitimate mail failing for 2–4 weeks, move to p=reject (and remove pct, or set it to 100).' }
  if (p === 'none' && rua) return { ...base, stage: 1, level: 'warn', record: r, detail: 'Step 1 of 3: monitoring. Fake emails are still delivered, but reports now show who sends as you. This is the right place to start.', fix: 'Read the reports for 2–4 weeks (use the report reader below). When only your own senders appear, change p=none to p=quarantine.' }
  return { ...base, stage: p === 'none' ? 1 : 0, level: 'bad', record: r, detail: `DMARC is monitoring only (p=${p ?? 'missing'}) with no reporting address, so fakes are delivered and you can't see them.`, fix: 'Add a reporting address (rua=mailto:dmarc@yourdomain) now, then move to p=quarantine and p=reject as the reports confirm your senders.' }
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
  const mistakes = findMistakes(txts(root), txts(dmarc), domain)
  const findings: Finding[] = [
    ...mistakes,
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

/** Plain-English headline that recognises a planned DMARC rollout instead of only shouting "not protected". */
export function headline(r: DomainReport): { level: Level; text: string } {
  const o = overall(r)
  const mistakes = r.findings.filter((f) => ['misplaced-dmarc', 'misplaced-spf', 'smart-quotes', 'spf-typo', 'dmarc-typo', 'dmarc-semicolons'].includes(f.id))
  if (mistakes.length) return { level: 'bad', text: `Fix the record mistake${mistakes.length > 1 ? 's' : ''} below first: receivers are ignoring part of your setup.` }
  const stage = r.findings.find((f) => f.id === 'dmarc')?.stage ?? 0
  if (o === 'good') return { level: 'good', text: 'Well protected: fake emails from this domain are rejected.' }
  if (stage === 2) return { level: 'warn', text: 'Step 2 of 3: fake emails now go to spam. Nearly there.' }
  if (stage === 1 && o !== 'bad') return { level: 'warn', text: 'Step 1 of 3: monitoring is on. Fakes still get through, but you are on the right path.' }
  return { level: 'bad', text: 'Not protected: anyone can send convincing fake emails from this domain.' }
}
