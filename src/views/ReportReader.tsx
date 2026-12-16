import { useState, type DragEvent } from 'react'
import { extractXml, nextPolicy, MIN_DAYS, parseReportXml, ptrName, summarise, type ParsedReport, type Summary } from '../lib/dmarcReport'

const day = (t: number) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '?')
const pc = (n: number) => `${(n * 100).toFixed(n > 0 && n < 0.01 ? 1 : 0)}%`

export function ReportReader() {
  const [sum, setSum] = useState<Summary | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [names, setNames] = useState<Record<string, string>>({})
  const [looking, setLooking] = useState(false)
  const [over, setOver] = useState(false)

  async function read(files: FileList | File[]) {
    setBusy(true); setErrors([]); setNames({})
    const reports: ParsedReport[] = []
    const errs: string[] = []
    const seen = new Set<string>()
    for (const f of Array.from(files).slice(0, 200)) {
      try {
        const xmls = extractXml(f.name, new Uint8Array(await f.arrayBuffer()))
        for (const x of xmls) {
          try {
            const r = parseReportXml(x)
            const key = `${r.org}|${r.id}`
            if (r.id && seen.has(key)) continue
            seen.add(key); reports.push(r)
          } catch (e) { errs.push(`${f.name}: ${e instanceof Error ? e.message : 'could not be read'}`) }
        }
      } catch (e) { errs.push(`${f.name}: ${e instanceof Error ? e.message : 'could not be opened'}`) }
    }
    setErrors(errs)
    setSum(reports.length ? summarise(reports) : null)
    setBusy(false)
  }
  function drop(e: DragEvent) { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) read(e.dataTransfer.files) }
  async function lookup() {
    if (!sum) return
    setLooking(true)
    const out: Record<string, string> = {}
    for (const s of sum.sources.slice(0, 25)) out[s.ip] = await ptrName(s.ip)
    setNames(out); setLooking(false)
  }

  return (
    <section className="panel" aria-labelledby="h-rr">
      <h2 id="h-rr">Read your DMARC reports</h2>
      <p>Mail providers such as Google and Microsoft email you daily reports as .zip or .gz files. Drop them here to see who is sending email as your domain, and whether it is safe to move to the next DMARC step.</p>
      <div className={`drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <label className="btn secondary" htmlFor="rr-files">Choose report files</label>
        <input id="rr-files" type="file" multiple accept=".zip,.gz,.xml,application/zip,application/gzip,text/xml,application/xml" className="vh" onChange={(e) => e.target.files && read(e.target.files)} />
        <span className="hint">or drag them here. Files are read in your browser and never uploaded.</span>
      </div>
      {busy && <p role="status">Reading reports…</p>}
      {errors.length > 0 && <div className="notice warn" role="alert"><strong>Some files couldn't be read:</strong><ul>{errors.slice(0, 5).map((e) => <li key={e}>{e}</li>)}</ul></div>}

      {sum && (
        <div className="rr-res" aria-live="polite">
          <p className={`dom-overall dom-${sum.verdict === 'ready' ? 'good' : 'warn'}`}>
            {sum.verdict === 'ready'
              ? `${pc(sum.passed / sum.total)} of mail passed DMARC. It looks safe to move to ${nextPolicy(sum.policy)}.`
              : sum.verdict === 'early'
                ? `${pc(sum.passed / sum.total)} of mail passed so far, but these reports cover only ${sum.days < 1 ? 'one day' : `${sum.days} day${sum.days === 1 ? '' : 's'}`}. Keep collecting until you have at least ${MIN_DAYS} days, so weekly senders such as newsletters and payroll show up, then check again before moving to ${nextPolicy(sum.policy)}.`
                : `${pc(sum.failShare)} of mail failed DMARC. Check the senders below before you change your policy.`}
          </p>
          <div className="scores">
            <div className="score"><div className="n">{sum.total.toLocaleString('en-GB')}</div><div className="l">messages reported</div></div>
            <div className="score"><div className="n">{sum.sources.length}</div><div className="l">sending servers</div></div>
            <div className="score"><div className="n">{sum.reports}</div><div className="l">reports, {day(sum.from)} to {day(sum.to)}</div></div>
          </div>
          <p className="sub">Domain{sum.domains.length > 1 ? 's' : ''}: {sum.domains.join(', ') || 'unknown'} · current policy p={sum.policy || '?'} · reported by {sum.reporters.slice(0, 4).join(', ')}{sum.reporters.length > 4 ? ` and ${sum.reporters.length - 4} more` : ''}</p>
          <div className="scroll" tabIndex={0} role="region" aria-label="Sending sources table, scrolls sideways">
            <table className="secs rr-table">
              <caption className="vh">Sending servers, most failures first</caption>
              <thead><tr><th scope="col">Sending server</th><th scope="col" className="num">Messages</th><th scope="col" className="num">Passed</th><th scope="col" className="num">Failed</th><th scope="col">Result</th></tr></thead>
              <tbody>
                {sum.sources.slice(0, 50).map((s) => (
                  <tr key={s.ip}>
                    <td><code>{s.ip}</code>{names[s.ip] && <div className="ptr">{names[s.ip]}</div>}</td>
                    <td className="num">{s.total.toLocaleString('en-GB')}</td>
                    <td className="num">{s.passed.toLocaleString('en-GB')}</td>
                    <td className="num">{s.failed.toLocaleString('en-GB')}</td>
                    <td><span className={`fd-badge fd-${s.failed === 0 ? 'good' : s.passed === 0 ? 'bad' : 'warn'}`}>{s.failed === 0 ? 'Passes' : s.passed === 0 ? 'Fails' : 'Mixed'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="actions">
            <button type="button" className="btn secondary" onClick={lookup} disabled={looking}>{looking ? 'Looking up…' : 'Look up server names'}</button>
          </div>
          <p className="ev-note">Looking up names sends each server's IP address (not your reports) to Cloudflare's public DNS service.</p>
          <h3>How to read this</h3>
          <ul>
            <li><strong>Passes:</strong> your own mail server or a service you authorised. Nothing to do.</li>
            <li><strong>Fails or mixed, and you recognise it</strong> (for example a newsletter, booking or text-message service): add it to your SPF record or ask the provider to set up DKIM for your domain, before you tighten DMARC.</li>
            <li><strong>Fails, and you don't recognise it:</strong> probably someone spoofing your domain, or mail forwarded by another server. This is exactly what quarantine and reject will block.</li>
          </ul>
        </div>
      )}
    </section>
  )
}
