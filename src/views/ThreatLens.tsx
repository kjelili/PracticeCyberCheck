import { useMemo } from 'react'
import { ALL_QUESTIONS } from '../data/questions'
import { THREATS, exposure, type Exposure } from '../data/threats'

const LABEL: Record<Exposure, string> = { unknown: 'Not assessed yet', exposed: 'Exposed', partly: 'Partly protected', protected: 'Protected' }
const CRITICAL = new Set(ALL_QUESTIONS.filter((q) => q.w === 'critical').map((q) => q.id))
const TITLE = Object.fromEntries(ALL_QUESTIONS.map((q) => [q.id, q.t]))

export function ThreatLens({ answers }: { answers: Record<string, string> }) {
  const rows = useMemo(() => THREATS.map((t) => ({ t, e: exposure(t, answers, CRITICAL) })), [answers])
  return (
    <section className="panel" id="threats" aria-labelledby="h-threats">
      <h2 id="h-threats">Threat lens: what attackers could use against you</h2>
      <p className="sub">These are the attacks hitting UK health and care organisations now. Each one shows how well your answers protect you, and which gaps to close first.</p>
      <ul className="threats">
        {rows.map(({ t, e }) => (
          <li key={t.id} className={`th th-${e.level}`}>
            <div className="th-head">
              <strong>{t.name}</strong>
              <span className={`th-badge th-${e.level}`}>{LABEL[e.level]}</span>
            </div>
            <p className="th-why">{t.why} <a href={t.src.url} rel="noopener noreferrer" target="_blank">Source</a></p>
            {e.gaps.length > 0 && (
              <details>
                <summary>{e.gaps.length === 1 ? '1 gap leaves' : `${e.gaps.length} gaps leave`} you open to this</summary>
                <ul>{e.gaps.map((q) => <li key={q}>{TITLE[q]}</li>)}</ul>
              </details>
            )}
            {e.level === 'unknown' && <p className="th-why">Answer {t.qs.length} related questions to see your exposure.</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
