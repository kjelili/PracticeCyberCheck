import { useState } from 'react'
import { CONTACT_FIELDS, DRILL, INJECTS } from '../data/drill'
import type { Drill as DrillState, State } from '../lib/storage'

interface Props {
  state: State
  setDrill: (d: Partial<DrillState>) => void
  setContact: (id: string, v: string) => void
  onPdf: (kind: 'exercise' | 'contacts') => void
  busy: boolean
}

export function Drill({ state, setDrill, setContact, onPdf, busy }: Props) {
  const d = state.drill
  const [step, setStep] = useState(0)
  const inj = INJECTS[step]
  const gapCount = INJECTS.filter((i) => d.gaps[i.id]).length
  const setNote = (id: string, v: string) => { const notes = { ...d.notes }; if (v.trim()) notes[id] = v.slice(0, 1500); else delete notes[id]; setDrill({ notes }) }
  const setGap = (id: string, on: boolean) => { const gaps = { ...d.gaps }; if (on) gaps[id] = true; else delete gaps[id]; setDrill({ gaps }) }

  return (
    <main id="main" className="wrap" tabIndex={-1}>
      <section className="panel" aria-labelledby="h-drill">
        <h1 id="h-drill" className="h1">Outage drill: {DRILL.title}</h1>
        <p>A 20–30 minute tabletop exercise for the whole team. Run it at a practice meeting. You finish with a signed exercise record (evidence for DSPT 7.1.2 and 7.1.7) and a printable emergency contacts card (DSPT 7.3.2).</p>
        <p className="sub">{DRILL.intro}</p>
        <div className="grid3">
          <div><label className="f" htmlFor="dDate">Exercise date</label><input id="dDate" type="date" value={d.date} onChange={(e) => setDrill({ date: e.target.value })} /></div>
          <div><label className="f" htmlFor="dFac">Facilitator</label><input id="dFac" value={d.facilitator} maxLength={120} onChange={(e) => setDrill({ facilitator: e.target.value })} /></div>
          <div><label className="f" htmlFor="dAtt">Attended by (names or roles)</label><input id="dAtt" value={d.attendees} maxLength={600} onChange={(e) => setDrill({ attendees: e.target.value })} /></div>
        </div>
      </section>

      <section className="panel" aria-labelledby="h-inject">
        <ol className="steps" aria-label="Exercise updates">
          {INJECTS.map((i, n) => (
            <li key={i.id}>
              <button type="button" aria-current={n === step ? 'step' : undefined} onClick={() => setStep(n)}>
                <span className="sn">{n + 1}</span><span className="st">{i.time}</span>{d.notes[i.id] && <span className="vh"> (notes recorded)</span>}
                {d.gaps[i.id] && <span className="dot" aria-label="gap found" />}
              </button>
            </li>
          ))}
        </ol>
        <p className="inj-time">{inj.time}</p>
        <h2 id="h-inject">{inj.title}</h2>
        <p className="inj-sit">{inj.situation}</p>
        <h3>Discuss</h3>
        <ul>{inj.questions.map((q) => <li key={q}>{q}</li>)}</ul>
        <label className="f" htmlFor={`n-${inj.id}`}>What would you actually do?</label>
        <textarea id={`n-${inj.id}`} rows={4} maxLength={1500} value={d.notes[inj.id] ?? ''} onChange={(e) => setNote(inj.id, e.target.value)} placeholder="Who does what, using which numbers, lists or forms?" />
        <label className="chk"><input type="checkbox" checked={!!d.gaps[inj.id]} onChange={(e) => setGap(inj.id, e.target.checked)} /> We found a gap here (not known, not written down, or not possible)</label>
        <details className="gp">
          <summary>Show good practice (after you have discussed it)</summary>
          <ul>{inj.goodPractice.map((g) => <li key={g}>{g}</li>)}</ul>
        </details>
        <div className="actions">
          <button type="button" className="btn secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Previous update</button>
          {step < INJECTS.length - 1
            ? <button type="button" className="btn" onClick={() => setStep(step + 1)}>Next update</button>
            : <a className="btn" href="#drill-finish" onClick={(e) => { e.preventDefault(); document.getElementById('drill-finish')?.scrollIntoView(); document.getElementById('dAct')?.focus() }}>Finish the exercise</a>}
        </div>
      </section>

      <section className="panel" id="drill-finish" aria-labelledby="h-finish">
        <h2 id="h-finish">Actions and record</h2>
        <p className="sub">{gapCount === 0 ? 'No gaps marked yet.' : `${gapCount} update${gapCount > 1 ? 's' : ''} raised a gap. Turn each into an action with an owner and a date.`}</p>
        <label className="f" htmlFor="dAct">Actions agreed (owner and date)</label>
        <textarea id="dAct" rows={5} maxLength={2000} value={d.actions} onChange={(e) => setDrill({ actions: e.target.value })} placeholder={'Print tomorrow\'s appointment lists every evening – reception lead – from 1 Feb\nAdd GP IT out-of-hours number to contacts card – practice manager – this week'} />
        <div className="actions">
          <button type="button" className="btn" disabled={busy} onClick={() => onPdf('exercise')}>Download exercise record (PDF)</button>
        </div>
      </section>

      <section className="panel" aria-labelledby="h-contacts">
        <h2 id="h-contacts">Emergency contacts card</h2>
        <p className="sub">When systems are down you can't look numbers up. Fill this in, print it, and keep copies away from computers.</p>
        <div className="contacts-grid">
          {CONTACT_FIELDS.map((f) => (
            <div key={f.id}><label className="f" htmlFor={`c-${f.id}`}>{f.label}</label><input id={`c-${f.id}`} value={state.contacts[f.id] ?? ''} maxLength={160} placeholder={f.hint} onChange={(e) => setContact(f.id, e.target.value)} /></div>
          ))}
        </div>
        <div className="actions"><button type="button" className="btn" disabled={busy} onClick={() => onPdf('contacts')}>Download contacts card (PDF)</button></div>
      </section>
    </main>
  )
}
