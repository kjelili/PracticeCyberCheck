import { useEffect, useMemo, useRef, useState } from 'react'
import { SECTIONS, TOTAL_QUESTIONS, QUESTION_SET, type Answer } from './data/questions'
import { ANSWER_LABEL, band, compute, frameworkName, pct, type Result } from './lib/scoring'
import { DSPT_VERSION, EVIDENCE, dsptLabel, uncoveredMandatory } from './data/evidence'
import { compare, signed } from './lib/compare'
import { addSnapshot, emptyState, fromFile, loadState, MAX_EVIDENCE, saveState, toFile, type Snapshot, type State } from './lib/storage'
import { Privacy, AccessibilityStatement } from './pages'
import { ThreatLens } from './views/ThreatLens'
import { EmailCheck } from './views/EmailCheck'
import { Drill } from './views/Drill'
import { Assets } from './views/Assets'
import type { Drill as DrillState } from './lib/storage'

const OPTIONS: Answer[] = ['yes', 'partly', 'no', 'unsure', 'na']
type Route = 'home' | 'privacy' | 'accessibility' | 'email' | 'drill' | 'assets'
const ROUTES: Route[] = ['privacy', 'accessibility', 'email', 'drill', 'assets']
const routeFromHash = (): Route => ROUTES.find((r) => location.hash === `#${r}`) ?? 'home'

const colourFor = (p: number | null, crit: number) => (crit > 0 ? 'var(--red)' : p === null ? 'var(--muted)' : p >= 85 ? 'var(--green)' : p >= 60 ? 'var(--amber)' : 'var(--red)')

function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000)
}

export default function App() {
  const [state, setState] = useState<State>(() => loadState())
  const [route, setRoute] = useState<Route>(routeFromHash)
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [compareId, setCompareId] = useState<string>('')
  const resetRef = useRef<HTMLDialogElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const result = useMemo(() => compute(state.answers), [state.answers])
  const baseline: Snapshot | undefined = state.snapshots.find((x) => x.id === compareId) ?? state.snapshots[state.snapshots.length - 1]

  useEffect(() => { saveState(state) }, [state])
  useEffect(() => {
    const on = () => setRoute((prev) => {
      const next = routeFromHash()
      if (next !== prev) window.scrollTo(0, 0)
      return next
    })
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 4000); return () => clearTimeout(t) } }, [toast])

  const setAnswer = (id: string, a: Answer) => setState((s) => ({ ...s, answers: { ...s.answers, [id]: a } }))
  const setOwner = (id: string, k: 'who' | 'due', v: string) =>
    setState((s) => ({ ...s, owners: { ...s.owners, [id]: { ...(s.owners[id] ?? { who: '', due: '' }), [k]: v } } }))
  const setMeta = (k: keyof State['meta'], v: string) => setState((s) => ({ ...s, meta: { ...s.meta, [k]: v } }))
  const setEvidence = (id: string, v: string) => setState((s) => {
    const evidence = { ...s.evidence }
    if (v.trim()) evidence[id] = v.slice(0, MAX_EVIDENCE); else delete evidence[id]
    return { ...s, evidence }
  })
  function saveSnapshot(label: string) {
    const { state: next, dropped } = addSnapshot(state, label)
    setState(next)
    setCompareId('')
    setToast(dropped ? `Snapshot saved. The oldest one (${dropped.date}) was removed to keep the last 12.` : 'Snapshot saved. Future changes will be compared with it.')
  }
  function deleteSnapshot(id: string) {
    setState((s) => ({ ...s, snapshots: s.snapshots.filter((x) => x.id !== id) }))
    if (compareId === id) setCompareId('')
    setToast('Snapshot deleted.')
  }

  const setDrill = (d: Partial<DrillState>) => setState((s) => ({ ...s, drill: { ...s.drill, ...d } }))
  const setContact = (id: string, v: string) => setState((s) => {
    const contacts = { ...s.contacts }
    if (v.trim()) contacts[id] = v.slice(0, 160); else delete contacts[id]
    return { ...s, contacts }
  })
  async function drillPdf(kind: 'exercise' | 'contacts') {
    setBusy(true)
    try {
      const m = await import('./lib/drillPdf')
      const doc = kind === 'exercise' ? m.buildDrillRecord(state) : m.buildContactsCard(state)
      download(m.drillFileName(state, kind), doc.output('blob'))
      setToast(kind === 'exercise' ? 'Exercise record downloaded.' : 'Contacts card downloaded. Print it and keep copies away from computers.')
    } catch { setToast("Sorry, the PDF couldn't be created. Please try again.") } finally { setBusy(false) }
  }

  async function assetsPdf() {
    setBusy(true)
    try {
      const m = await import('./lib/drillPdf')
      download(m.assetFileName(state, 'pdf'), m.buildAssetRegister(state).output('blob'))
      setToast('Asset register downloaded.')
    } catch { setToast("Sorry, the PDF couldn't be created. Please try again.") } finally { setBusy(false) }
  }
  async function assetsCsv() {
    const [{ toCsv }, { localDate }, m] = await Promise.all([import('./lib/assets'), import('./lib/storage'), import('./lib/drillPdf')])
    download(m.assetFileName(state, 'csv'), new Blob(['\ufeff' + toCsv(state.assets, localDate())], { type: 'text/csv;charset=utf-8' }))
    setToast('Spreadsheet downloaded.')
  }
  async function makePdf() {
    setBusy(true)
    try {
      const { buildActionPlan, pdfFileName } = await import('./lib/pdf')
      const doc = buildActionPlan(state, result, baseline)
      download(pdfFileName(state), doc.output('blob'))
      setToast('Action plan downloaded.')
    } catch {
      setToast("Sorry, the PDF couldn't be created. Please try again.")
    } finally { setBusy(false) }
  }
  function exportFile() {
    const slug = (state.meta.name || 'assessment').replace(/[^a-z0-9]+/gi, '-').toLowerCase()
    download(`practicesecure-check-${slug}.json`, new Blob([toFile(state)], { type: 'application/json' }))
    setToast('Assessment saved to a file.')
  }
  function importFile(f?: File) {
    if (!f) return
    f.text().then((t) => { setState(fromFile(t)); setToast('Assessment opened.') })
      .catch(() => setToast("That file couldn't be opened. Choose a file saved from PracticeSecure Check."))
      .finally(() => { if (fileRef.current) fileRef.current.value = '' })
  }

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <div className="wrap">
          <a className="logo" href="#">
            <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 4 7v8c0 7.5 5.1 13.4 12 15 6.9-1.6 12-7.5 12-15V7z" fill="none" stroke="#fff" strokeWidth="2" /><path d="m10.5 16 4 4 7-8" stroke="#34d399" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            PracticeSecure Check
          </a>
          {route === 'home' && (
            <nav aria-label="Assessment file">
              <button type="button" onClick={exportFile}>Save to file</button>
              <button type="button" onClick={() => fileRef.current?.click()}>Open file</button>
              <button type="button" onClick={() => resetRef.current?.showModal()}>Start again</button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
            </nav>
          )}
        </div>
      </header>
      <nav className="tabsbar" aria-label="Tools">
        <div className="wrap">
          <a href="#" aria-current={route === 'home' ? 'page' : undefined}>Assessment</a>
          <a href="#email" aria-current={route === 'email' ? 'page' : undefined}>Email spoofing check</a>
          <a href="#drill" aria-current={route === 'drill' ? 'page' : undefined}>Outage drill</a>
          <a href="#assets" aria-current={route === 'assets' ? 'page' : undefined}>Asset register</a>
        </div>
      </nav>

      {route === 'privacy' ? <Privacy /> : route === 'accessibility' ? <AccessibilityStatement /> : route === 'email' ? (
        <EmailCheck domain={state.domain} onDomain={(d) => setState((s) => ({ ...s, domain: d }))} />
      ) : route === 'assets' ? (
        <Assets state={state} onChange={(assets) => setState((s) => ({ ...s, assets }))} onPdf={assetsPdf} busy={busy} onCsv={assetsCsv} />
      ) : route === 'drill' ? (
        <Drill state={state} setDrill={setDrill} setContact={setContact} onPdf={drillPdf} busy={busy} />
      ) : (
        <>
          <section className="hero">
            <div className="wrap">
              <h1>How ready is your GP practice for Cyber Essentials and the DSPT?</h1>
              <p>Answer {TOTAL_QUESTIONS} plain-English questions in about 15 minutes. You get a readiness score, a prioritised list of gaps and a PDF action plan for your practice meeting.</p>
              <p>Your answers stay in this browser. Nothing is sent to a server.</p>
              <ul className="pills" aria-label="Key facts"><li>Cyber Essentials v3.3 (Danzell)</li><li>DSPT data security standards</li><li>No sign-up</li><li>Works offline</li></ul>
            </div>
          </section>

          <div className="progress" role="status" aria-live="polite">
            <div className="wrap">
              <span>{result.answered} of {TOTAL_QUESTIONS} answered</span>
              <div className="bar" aria-hidden="true"><span style={{ width: `${(result.answered / TOTAL_QUESTIONS) * 100}%` }} /></div>
              <a href="#results" onClick={(e) => { e.preventDefault(); document.getElementById('results')?.focus(); document.getElementById('results')?.scrollIntoView() }}>See results</a>
            </div>
          </div>

          <main id="main" className="wrap" tabIndex={-1}>
            <section className="card" aria-labelledby="h-about">
              <h2 id="h-about">About your practice</h2>
              <p className="sub">Optional. These details only appear on your PDF action plan.</p>
              <div className="grid3">
                <div><label className="f" htmlFor="pName">Practice name</label><input id="pName" value={state.meta.name} maxLength={200} autoComplete="organization" onChange={(e) => setMeta('name', e.target.value)} /></div>
                <div><label className="f" htmlFor="pBy">Completed by</label><input id="pBy" value={state.meta.by} maxLength={200} autoComplete="name" onChange={(e) => setMeta('by', e.target.value)} /></div>
                <div><label className="f" htmlFor="pDate">Date</label><input id="pDate" type="date" value={state.meta.date} onChange={(e) => setMeta('date', e.target.value)} /></div>
              </div>
            </section>

            <p className="notice">For each question, answer for <strong>everything the practice is responsible for</strong>: desktops, laptops, phones and tablets used for practice work (including personally owned ones), servers, routers and cloud services. Choose <em>Not sure</em> rather than guessing. It is treated as a gap so it gets checked.</p>

            {SECTIONS.map((s, si) => (
              <section className="card" key={s.id} aria-labelledby={`h-${s.id}`}>
                <span className={`tag ${s.fw}`}>{frameworkName(s.fw)}</span>
                <h2 id={`h-${s.id}`}>{si + 1}. {s.title}</h2>
                <p className="sub">{s.intro}</p>
                {s.qs.map((q) => (
                  <fieldset className="q" key={q.id}>
                    <legend className="q-text">{q.t}{q.w === 'critical' && <span className="crit">Priority 1</span>}</legend>
                    {q.h && <p className="q-help">{q.h}</p>}
                    <div className="opts">
                      {OPTIONS.map((o) => (
                        <label key={o}>
                          <input type="radio" name={q.id} value={o} checked={state.answers[q.id] === o} onChange={() => setAnswer(q.id, o)} />
                          <span>{ANSWER_LABEL[o]}</span>
                        </label>
                      ))}
                    </div>
                    <details className="ev">
                      <summary>Evidence{state.evidence[q.id] ? <span className="ev-ok">Noted</span> : null}<span className="ev-std">{dsptLabel(q.id)}</span></summary>
                      <p className="ev-hint"><strong>Good evidence:</strong> {EVIDENCE[q.id]?.ev}</p>
                      <label className="f" htmlFor={`ev-${q.id}`}>Where is your evidence? (optional)</label>
                      <textarea id={`ev-${q.id}`} rows={2} maxLength={MAX_EVIDENCE} placeholder="For example: Shared drive › IG › MFA screenshots, March 2027" value={state.evidence[q.id] ?? ''} onChange={(e) => setEvidence(q.id, e.target.value)} />
                      <p className="ev-note">Describe where the evidence is kept. Don't paste passwords or patient information.</p>
                    </details>
                  </fieldset>
                ))}
              </section>
            ))}

            <Results result={result} />

            <ThreatLens answers={state.answers} />

            <Progress state={state} baseline={baseline} onSave={saveSnapshot} onDelete={deleteSnapshot} onPick={setCompareId} />

            <section className="card" aria-labelledby="h-plan">
              <div className="sec-head">
                <div><h2 id="h-plan">Action plan</h2><p className="sub">Gaps in priority order. Priority 1 items are automatic fails or mandatory requirements, so fix those first.</p></div>
                <button type="button" className="btn" onClick={makePdf} disabled={busy || result.answered === 0}>{busy ? 'Creating PDF…' : 'Download PDF action plan'}</button>
              </div>
              {result.gaps.length === 0 ? (
                <p className="sub">{result.answered ? 'No gaps among your answers. Well done.' : 'No gaps yet. Answer the questions above.'}</p>
              ) : (
                <ol className="gaps">
                  {result.gaps.map((g, i) => {
                    const o = state.owners[g.question.id]
                    return (
                      <li className="gap" key={g.question.id}>
                        <div className="h"><span className={`pri p${g.priority}`}>Priority {g.priority}</span><span className={`tag ${g.section.fw}`}>{frameworkName(g.section.fw)}</span><span className="ans">Your answer: {ANSWER_LABEL[g.answer]}</span></div>
                        <p className="t">{g.question.t}</p>
                        <p><strong>Action:</strong> {g.question.a}</p>
                        <p className="r">Reference: {g.question.r} · {dsptLabel(g.question.id)}</p>
                        {state.evidence[g.question.id] && <p className="r">Evidence: {state.evidence[g.question.id]}</p>}
                        <div className="owner">
                          <input aria-label={`Owner for action ${i + 1}`} placeholder="Owner" maxLength={120} value={o?.who ?? ''} onChange={(e) => setOwner(g.question.id, 'who', e.target.value)} />
                          <input aria-label={`Due date for action ${i + 1}`} placeholder="Due by" maxLength={60} value={o?.due ?? ''} onChange={(e) => setOwner(g.question.id, 'due', e.target.value)} />
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>

            <section className="card" aria-labelledby="h-next">
              <h2 id="h-next">Next steps and official sources</h2>
              <ul>
                <li>Cyber Essentials standard: <a href="https://www.ncsc.gov.uk/cyberessentials/resources" rel="noopener noreferrer" target="_blank">NCSC Requirements for IT Infrastructure</a>. Certification bodies use the <a href="https://iasme.co.uk/cyber-essentials/" rel="noopener noreferrer" target="_blank">IASME question set</a>.</li>
                <li>Data Security and Protection Toolkit: <a href="https://www.dsptoolkit.nhs.uk/" rel="noopener noreferrer" target="_blank">dsptoolkit.nhs.uk</a>. Practices submit every year and must reach Standards Met.</li>
                <li>Your ICB's GP IT service and your Data Protection Officer service can supply evidence for many technical items.</li>
              </ul>
              <details className="chg">
                <summary>Mandatory DSPT items this check doesn't cover ({uncoveredMandatory().length})</summary>
                <p className="sub" style={{ marginTop: 6 }}>From the {DSPT_VERSION} toolkit for GP practices. Prepare these separately for your submission. The <a href="#drill">Outage drill</a> already produces evidence for 7.1.2, 7.1.7 and 7.3.2.</p>
                <ul>{uncoveredMandatory().map((i) => <li key={i.ref}><strong>{i.ref}</strong> {i.text}</li>)}</ul>
              </details>
            </section>
          </main>
        </>
      )}

      <footer>
        <div className="wrap">
          <p><strong>Important:</strong> PracticeSecure Check is an independent self-assessment aid. It is not Cyber Essentials certification and it does not submit anything to the DSPT. It is not affiliated with or endorsed by the NHS, NHS England, NCSC or IASME.</p>
          <p>Question set {QUESTION_SET.version}, reviewed {QUESTION_SET.reviewed}. <a href="#privacy">Privacy</a> · <a href="#accessibility">Accessibility statement</a></p>
        </div>
      </footer>

      <dialog ref={resetRef} aria-labelledby="dlg-h" className="dlg">
        <h2 id="dlg-h">Start again?</h2>
        <p>Starting a reassessment? Keep your saved snapshots so you can compare. You can't undo this unless you saved to a file.</p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => { setState((s) => ({ ...emptyState(), snapshots: s.snapshots, drill: s.drill, contacts: s.contacts, domain: s.domain, assets: s.assets, meta: { ...emptyState().meta, name: s.meta.name } })); resetRef.current?.close(); setToast('Answers cleared. Your snapshots are kept.'); window.scrollTo(0, 0) }}>Clear answers, keep snapshots</button>
          <button type="button" className="btn danger" onClick={() => { setState(emptyState()); resetRef.current?.close(); setToast('Everything cleared.'); window.scrollTo(0, 0) }}>Clear everything</button>
          <button type="button" className="btn secondary" onClick={() => resetRef.current?.close()}>Cancel</button>
        </div>
      </dialog>
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </>
  )
}

function Results({ result: r }: { result: Result }) {
  const tiles: [string, number | null, number][] = [
    ['Overall readiness', pct(r.all), r.criticalGaps.all],
    ['Cyber Essentials', pct(r.ce), r.criticalGaps.ce],
    ['DSPT standards', pct(r.dspt), r.criticalGaps.dspt],
  ]
  const left = TOTAL_QUESTIONS - r.answered
  return (
    <section className="card" id="results" aria-labelledby="h-results" tabIndex={-1}>
      <h2 id="h-results">Your results</h2>
      {r.answered === 0 ? <p className="sub">Answer at least one question to see your results. Scores update as you go.</p> : (
        <>
          <div className="scores">
            {tiles.map(([label, p, crit]) => {
              const b = band(p, crit)
              return (
                <div className="score" key={label}>
                  <div className="n" style={{ color: colourFor(p, crit) }}>{p === null ? '–' : `${p}%`}</div>
                  <div className="l">{label}</div>
                  <span className={`band b-${b.key}`}>{b.label}</span>
                </div>
              )
            })}
          </div>
          {r.criticalGaps.all > 0
            ? <p className="notice warn"><strong>{r.criticalGaps.all} Priority 1 gap{r.criticalGaps.all > 1 ? 's' : ''}.</strong> Each is an automatic fail for Cyber Essentials or a mandatory DSPT requirement. Fix these before you apply or submit, whatever your percentage score.</p>
            : <p className="notice">No Priority 1 gaps among your answers so far. Keep evidence, such as screenshots, policies and training records, ready for your assessor or DSPT submission.</p>}
          {left > 0 && <p className="sub">{left} question{left > 1 ? 's' : ''} still unanswered. Scores only count answered questions.</p>}
          <h3>Score by area</h3>
          <table className="secs">
            <thead><tr><th scope="col">Area</th><th scope="col" className="hide-sm">Progress</th><th scope="col" className="num">Score</th><th scope="col" className="num">Gaps</th></tr></thead>
            <tbody>
              {r.sections.map((s) => {
                const p = pct(s)
                return (
                  <tr key={s.section.id}>
                    <td>{s.section.title}</td>
                    <td className="hide-sm"><div className="mini"><span style={{ width: `${p ?? 0}%`, background: colourFor(p, 0) }} /></div></td>
                    <td className="num">{p === null ? '–' : `${p}%`}</td>
                    <td className="num">{s.gaps}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}

function Progress({ state, baseline, onSave, onDelete, onPick }: { state: State; baseline?: Snapshot; onSave: (label: string) => void; onDelete: (id: string) => void; onPick: (id: string) => void }) {
  const [label, setLabel] = useState('')
  const cmp = useMemo(() => (baseline ? compare(baseline.answers, state.answers) : null), [baseline, state.answers])
  const fmt = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) }
  const snapName = (x: Snapshot) => `${fmt(x.date)}${x.label ? ` – ${x.label}` : ''}`
  return (
    <section className="card" id="track" aria-labelledby="h-track">
      <h2 id="h-track">Track progress</h2>
      <p className="sub">Save a snapshot of today's answers, then reassess later (for example every quarter) to see what has improved. Snapshots stay in this browser and in your saved file.</p>
      <form className="snap-form" onSubmit={(e) => { e.preventDefault(); onSave(label); setLabel('') }}>
        <div><label className="f" htmlFor="snapLabel">Snapshot name (optional)</label><input id="snapLabel" value={label} maxLength={80} placeholder="For example: Q1 baseline" onChange={(e) => setLabel(e.target.value)} /></div>
        <button type="submit" className="btn secondary">Save snapshot</button>
      </form>
      {state.snapshots.length > 0 && (
        <>
          <h3>Saved snapshots</h3>
          <ul className="snaps">
            {[...state.snapshots].reverse().map((x) => {
              const r = compute(x.answers)
              const p = pct(r.all)
              return (
                <li key={x.id}>
                  <span className="sn">{snapName(x)}</span>
                  <span className="sp">{p === null ? '–' : `${p}%`}{r.criticalGaps.all ? ` · ${r.criticalGaps.all} P1` : ''}</span>
                  <button type="button" className="link danger" onClick={() => onDelete(x.id)} aria-label={`Delete snapshot ${snapName(x)}`}>Delete</button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {baseline && cmp && (
        <div className="cmp">
          <div className="cmp-head">
            <label className="f" htmlFor="cmpWith">Compare current answers with</label>
            <select id="cmpWith" value={baseline.id} onChange={(e) => onPick(e.target.value)}>
              {[...state.snapshots].reverse().map((x) => <option key={x.id} value={x.id}>{snapName(x)}</option>)}
            </select>
          </div>
          <div className="scores">
            {([['Overall', 'all'], ['Cyber Essentials', 'ce'], ['DSPT', 'dspt']] as const).map(([l, k]) => {
              const d = cmp.delta[k]
              const b = pct(cmp.before[k]), a = pct(cmp.after[k])
              return (
                <div className="score" key={k}>
                  <div className={`n ${d === null ? '' : d > 0 ? 'up' : d < 0 ? 'down' : ''}`}>{signed(d)}</div>
                  <div className="l">{l}: {b === null ? '–' : `${b}%`} → {a === null ? '–' : `${a}%`}</div>
                </div>
              )
            })}
          </div>
          <p className="cmp-sum">
            <strong>{cmp.closed.length}</strong> gap{cmp.closed.length === 1 ? '' : 's'} closed · <strong>{cmp.opened.length}</strong> new · <strong>{cmp.improved.length}</strong> improved · <strong>{cmp.worsened.length}</strong> worse · <strong>{cmp.stillOpen.length}</strong> unchanged
            {cmp.delta.critical !== 0 && <> · Priority 1 gaps {signed(cmp.delta.critical)}</>}
          </p>
          <ChangeList title="Closed since then" items={cmp.closed} tone="good" />
          <ChangeList title="New gaps since then" items={cmp.opened} tone="bad" />
          <ChangeList title="Got worse" items={cmp.worsened} tone="bad" />
          <ChangeList title="Improved but still open" items={cmp.improved} tone="good" />
        </div>
      )}
    </section>
  )
}

function ChangeList({ title, items, tone }: { title: string; items: ReturnType<typeof compare>['closed']; tone: 'good' | 'bad' }) {
  if (!items.length) return null
  const lab = (a: Answer | undefined) => (a ? ANSWER_LABEL[a] : 'Not answered')
  return (
    <details className={`chg ${tone}`} open={items.length <= 5}>
      <summary>{title} ({items.length})</summary>
      <ul>{items.map((c) => <li key={c.question.id}><span className={`pri p${c.priority}`}>P{c.priority}</span> {c.question.t} <span className="was">{lab(c.before)} → {lab(c.after)}</span></li>)}</ul>
    </details>
  )
}
