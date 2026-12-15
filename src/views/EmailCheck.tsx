import { useState, type FormEvent } from 'react'
import { checkDomain, normaliseDomain, overall, type DomainReport, type Level } from '../lib/dns'

const LV: Record<Level, string> = { good: 'Good', warn: 'Improve', bad: 'Fix now', info: 'Info' }

export function EmailCheck({ domain, onDomain }: { domain: string; onDomain: (d: string) => void }) {
  const [input, setInput] = useState(domain)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [report, setReport] = useState<DomainReport | null>(null)

  async function run(e: FormEvent) {
    e.preventDefault()
    const d = normaliseDomain(input)
    setReport(null)
    if (!d) { setErr('Enter a domain like riversidesurgery.co.uk or your website address.'); return }
    setErr(''); setBusy(true); onDomain(d)
    try { setReport(await checkDomain(d)) } catch (x) {
      setErr(x instanceof Error && x.message.includes('does not exist') ? x.message : "Couldn't reach the DNS service. Check your connection and try again.")
    } finally { setBusy(false) }
  }

  const o = report ? overall(report) : null
  return (
    <main id="main" className="wrap" tabIndex={-1}>
      <section className="card" aria-labelledby="h-email">
        <h1 id="h-email" className="h1">Can someone send fake emails as your practice?</h1>
        <p>Scam texts and emails that look like they come from a GP practice are common after cyber incidents. This check reads your domain's public email security records (SPF, DMARC and MTA-STS) and tells you what to fix. It takes a few seconds.</p>
        <p className="sub">Check your practice website domain even if you only use NHSmail: attackers can still spoof the domain your patients know.</p>
        <form className="dom-form" onSubmit={run}>
          <div><label className="f" htmlFor="dom">Practice domain or website address</label>
            <input id="dom" value={input} onChange={(e) => setInput(e.target.value)} placeholder="riversidesurgery.co.uk" autoComplete="url" inputMode="url" spellCheck={false} maxLength={300} aria-describedby={err ? 'dom-err' : 'dom-help'} aria-invalid={!!err} /></div>
          <button type="submit" className="btn" disabled={busy}>{busy ? 'Checking…' : 'Check domain'}</button>
        </form>
        <p id="dom-help" className="ev-note">Only the domain name is sent, to Cloudflare's public DNS service (Google if Cloudflare is unavailable). Nothing else leaves your browser.</p>
        {err && <p id="dom-err" className="notice warn" role="alert">{err}</p>}
      </section>

      {report && o && (
        <section className="card" aria-labelledby="h-res" aria-live="polite">
          <h2 id="h-res">Results for {report.domain}</h2>
          <p className={`dom-overall dom-${o}`}>{o === 'good' ? 'Well protected against email spoofing.' : o === 'warn' ? 'Partly protected: a few improvements will stop most spoofing.' : 'Not protected: anyone can send convincing fake emails from this domain.'}</p>
          <ul className="findings">
            {report.findings.map((f) => (
              <li key={f.id} className={`fd fd-${f.level}`}>
                <div className="fd-head"><strong>{f.title}</strong><span className={`fd-badge fd-${f.level}`}>{LV[f.level]}</span></div>
                <p>{f.detail}</p>
                {f.record && <p className="fd-rec"><code>{f.record}</code></p>}
                {f.fix && <p><strong>What to do:</strong> {f.fix}</p>}
              </li>
            ))}
          </ul>
          <p className="sub">DNSSEC: {report.dnssec ? 'validated, so these records cannot easily be forged in transit.' : 'not validated. Consider asking your domain provider to switch it on.'}</p>
          <p className="sub">Next step: send these results to whoever manages your domain, such as your website provider or ICB GP IT, and ask them to reach DMARC p=reject. Then mark the related answers in the assessment.</p>
        </section>
      )}
    </main>
  )
}
