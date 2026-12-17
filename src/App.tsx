import { useEffect, useMemo, useRef, useState } from 'react'
import { SECTIONS, TOTAL_QUESTIONS, QUESTION_SET, type Answer } from './data/questions'
import { ANSWER_LABEL, band, compute, frameworkName, pct, type Result } from './lib/scoring'
import { DSPT_VERSION, EVIDENCE, dsptLabel, uncoveredMandatory } from './data/evidence'
import { compare, signed } from './lib/compare'
import { addSnapshot, emptyState, fromFile, localDate, loadState, MAX_EVIDENCE, saveState, toFile, type Snapshot, type State } from './lib/storage'
import { statusOf } from './lib/assets'
import { Privacy, AccessibilityStatement } from './pages'
import { ThreatLens } from './views/ThreatLens'
import { EmailCheck } from './views/EmailCheck'
import { Drill } from './views/Drill'
import { Assets } from './views/Assets'
import { Icon, ShieldGauge } from './Icon'
import { Explain } from './Explain'
import { mailto, supplierEmail, validEmail, type Message } from './lib/supplier'
import type { Gap } from './lib/scoring'
import type { Drill as DrillState } from './lib/storage'

const OPTIONS: Answer[] = ['yes', 'partly', 'no', 'unsure', 'na']
const CRITICAL = SECTIONS.flatMap((s) => s.qs.filter((q) => q.w === 'critical'))
type Route = 'home' | 'quick' | 'check' | 'plan' | 'tools' | 'email' | 'drill' | 'assets' | 'more' | 'privacy' | 'accessibility'
const ROUTES: Route[] = ['quick', 'check', 'plan', 'tools', 'email', 'drill', 'assets', 'more', 'privacy', 'accessibility']
const SHORT: Record<string, string> = { fw: 'Firewalls', sc: 'Configuration', su: 'Updates', ua: 'User access', mp: 'Malware', d1: 'Data and governance', d2: 'People', d3: 'Incidents', d4: 'Technology and suppliers' }

function parseHash(): { route: Route; sec: number } {
  const [r, n] = location.hash.slice(1).split('/')
  const route = (ROUTES as string[]).includes(r) ? (r as Route) : 'home'
  const sec = Math.min(SECTIONS.length, Math.max(1, Number.parseInt(n ?? '1', 10) || 1))
  return { route, sec }
}

const colourFor = (p: number | null, crit: number) => (crit > 0 ? 'var(--red)' : p === null ? 'var(--muted)' : p >= 85 ? 'var(--green)' : p >= 60 ? 'var(--amber)' : 'var(--red)')
const TITLES: Record<Route, string> = { home: 'Home', quick: 'Quick start', check: 'Readiness check', plan: 'Action plan', tools: 'Tools', email: 'Email spoofing check', drill: 'Outage drill', assets: 'Asset register', more: 'Practice and file', privacy: 'Privacy', accessibility: 'Accessibility' }

function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export default function App() {
  const [state, setState] = useState<State>(() => { const s = loadState(); const h = parseHash(); return h.route === 'check' ? { ...s, lastSec: h.sec } : s })
  const [{ route, sec }, setNav] = useState(parseHash)
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [compareId, setCompareId] = useState<string>('')
  const resetRef = useRef<HTMLDialogElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const result = useMemo(() => compute(state.answers), [state.answers])
  const baseline: Snapshot | undefined = state.snapshots.find((x) => x.id === compareId) ?? state.snapshots[state.snapshots.length - 1]

  useEffect(() => { saveState(state) }, [state])
  useEffect(() => {
    const on = () => {
      const next = parseHash()
      if (next.route === 'check') setState((s) => (s.lastSec === next.sec ? s : { ...s, lastSec: next.sec }))
      setNav((prev) => {
        if (next.route !== prev.route || next.sec !== prev.sec) {
          window.scrollTo(0, 0)
          requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }))
        }
        return next
      })
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => { document.title = route === 'home' ? 'PracticeSecure Check – cyber readiness for GP practices' : `${TITLES[route]} – PracticeSecure Check` }, [route])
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
    } catch { setToast("The PDF couldn't be created. Try again.") } finally { setBusy(false) }
  }
  async function assetsPdf() {
    setBusy(true)
    try {
      const m = await import('./lib/drillPdf')
      download(m.assetFileName(state, 'pdf'), m.buildAssetRegister(state).output('blob'))
      setToast('Asset register downloaded.')
    } catch { setToast("The PDF couldn't be created. Try again.") } finally { setBusy(false) }
  }
  async function assetsCsv() {
    const [{ toCsv }, m] = await Promise.all([import('./lib/assets'), import('./lib/drillPdf')])
    download(m.assetFileName(state, 'csv'), new Blob(['﻿' + toCsv(state.assets, localDate())], { type: 'text/csv;charset=utf-8' }))
    setToast('Spreadsheet downloaded.')
  }
  async function makePdf() {
    setBusy(true)
    try {
      const { buildActionPlan, pdfFileName } = await import('./lib/pdf')
      download(pdfFileName(state), buildActionPlan(state, result, baseline).output('blob'))
      setToast('Action plan downloaded.')
    } catch { setToast("The PDF couldn't be created. Try again.") } finally { setBusy(false) }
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

  const firstOpen = SECTIONS.findIndex((s) => s.qs.some((q) => !state.answers[q.id]))
  const nav: [Route, string, string, string][] = [
    ['home', 'Home', 'Home', 'home'], ['check', 'Readiness check', 'Check', 'check'], ['plan', 'Action plan', 'Plan', 'plan'],
    ['email', 'Email spoofing check', '', 'mail'], ['drill', 'Outage drill', '', 'drill'], ['assets', 'Asset register', '', 'assets'],
    ['tools', '', 'Tools', 'tools'], ['more', 'Practice and file', 'More', 'more'],
  ]
  const isTool = route === 'email' || route === 'drill' || route === 'assets' || route === 'tools'
  const current = (r: Route) => (route === r || (r === 'tools' && isTool) || (r === 'check' && route === 'quick') ? 'page' : undefined)

  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <aside className="rail" aria-label="PracticeSecure Check">
        <a className="brand" href="#"><img src="/logo.svg" width="36" height="36" alt="" /><span>PracticeSecure<br />Check</span></a>
        <nav aria-label="Main">
          {nav.filter((n) => n[1]).map(([r, label, , ic], i) => (
            <a key={r} href={r === 'home' ? '#' : `#${r}`} aria-current={route === r ? 'page' : undefined} className={i === 3 ? 'gap-above' : undefined}>
              <Icon name={ic} size={20} /><span>{label}</span>
            </a>
          ))}
        </nav>
        <p className="rail-note">Answers stay in this browser.</p>
      </aside>

      <div className="frame">
        <header className="appbar">
          <a className="appbar-brand" href="#" aria-label="PracticeSecure Check home"><img src="/logo.svg" width="30" height="30" alt="" /></a>
          <span className="appbar-title">{route === 'home' ? 'PracticeSecure Check' : TITLES[route]}</span>
        </header>

        {route === 'privacy' ? <Privacy /> : route === 'accessibility' ? <AccessibilityStatement />
          : route === 'email' ? <EmailCheck domain={state.domain} onDomain={(d) => setState((s) => ({ ...s, domain: d }))} />
          : route === 'assets' ? <Assets state={state} onChange={(assets) => setState((s) => ({ ...s, assets }))} onPdf={assetsPdf} busy={busy} onCsv={assetsCsv} />
          : route === 'drill' ? <Drill state={state} setDrill={setDrill} setContact={setContact} onPdf={drillPdf} busy={busy} />
          : route === 'tools' ? <Tools state={state} />
          : route === 'check' ? <Check sec={sec} state={state} result={result} setAnswer={setAnswer} setEvidence={setEvidence} />
          : route === 'quick' ? <Quick state={state} setAnswer={setAnswer} setEvidence={setEvidence} />
          : route === 'more' ? (
            <main id="main" className="wrap" tabIndex={-1}>
              <h1 className="page-h">Practice and file</h1>
              <section className="panel" aria-labelledby="h-about">
                <h2 id="h-about">About your practice</h2>
                <p className="sub">Optional. These details only appear on your PDFs.</p>
                <div className="grid3">
                  <div><label className="f" htmlFor="pName">Practice name</label><input id="pName" value={state.meta.name} maxLength={200} autoComplete="organization" onChange={(e) => setMeta('name', e.target.value)} /></div>
                  <div><label className="f" htmlFor="pBy">Completed by</label><input id="pBy" value={state.meta.by} maxLength={200} autoComplete="name" onChange={(e) => setMeta('by', e.target.value)} /></div>
                  <div><label className="f" htmlFor="pDate">Date</label><input id="pDate" type="date" value={state.meta.date} onChange={(e) => setMeta('date', e.target.value)} /></div>
                </div>
                <label className="f" htmlFor="pIt">IT supplier's email (optional)</label>
                <input id="pIt" type="email" value={state.itEmail} maxLength={120} autoComplete="off" placeholder="e.g. servicedesk@yourITcompany.co.uk" onChange={(e) => setState((s) => ({ ...s, itEmail: e.target.value }))} />
                <p className="hint">Used for the "Email your IT supplier" buttons on your action plan.</p>
              </section>
              <section className="panel" aria-labelledby="h-file">
                <h2 id="h-file">Your assessment file</h2>
                <p className="sub">Everything is kept in this browser only. Save a file to back it up, move it to another computer or share it with a colleague.</p>
                <div className="actions">
                  <button type="button" className="btn" onClick={exportFile}><Icon name="down" size={20} />Save to file</button>
                  <button type="button" className="btn secondary" onClick={() => fileRef.current?.click()}><Icon name="file" size={20} />Open file</button>
                  <button type="button" className="btn ghost-danger" onClick={() => resetRef.current?.showModal()}>Start again</button>
                </div>
              </section>
              <section className="panel" aria-labelledby="h-about-app">
                <h2 id="h-about-app">About this app</h2>
                <p>PracticeSecure Check is an independent self-assessment aid. It is not Cyber Essentials certification and it does not submit anything to the DSPT. It is not affiliated with or endorsed by the NHS, NHS England, NCSC or IASME.</p>
                <p className="sub">Question set {QUESTION_SET.version}, reviewed {QUESTION_SET.reviewed}. <a href="#privacy">Privacy notice</a>. <a href="#accessibility">Accessibility statement</a>.</p>
              </section>
            </main>
          ) : route === 'plan' ? (
            <main id="main" className="wrap" tabIndex={-1}>
              <div className="page-top">
                <div><h1 className="page-h">Action plan</h1><p className="sub">Your scores, the threats you're exposed to and every gap in priority order.</p></div>
                <button type="button" className="btn" onClick={makePdf} disabled={busy || result.answered === 0}><Icon name="down" size={20} />{busy ? 'Creating PDF…' : 'Download PDF action plan'}</button>
              </div>
              <Results result={result} />
              <ThreatLens answers={state.answers} />
              {result.gaps.length > 0 && <SupplierPanel state={state} gaps={result.gaps} setEmail={(v) => setState((s) => ({ ...s, itEmail: v }))} toast={setToast} />}
              <section className="panel" aria-labelledby="h-plan">
                <h2 id="h-plan">Gaps to fix</h2>
                <p className="sub">Priority 1 items are automatic fails or mandatory requirements, so fix those first. Add an owner and a date to turn this into a plan.</p>
                {result.gaps.length === 0 ? (
                  <p className="empty">{result.answered ? 'No gaps among your answers. Keep your evidence ready for your assessor.' : <>No gaps yet. <a href="#check">Start the readiness check</a> to build your plan.</>}</p>
                ) : (
                  <ol className="gaps">
                    {result.gaps.map((g, i) => {
                      const o = state.owners[g.question.id]
                      return (
                        <li className={`gap g-p${g.priority}`} key={g.question.id}>
                          <div className="h"><span className={`pri p${g.priority}`}>Priority {g.priority}</span><span className={`tag ${g.section.fw}`}>{frameworkName(g.section.fw)}</span><span className="ans">Your answer: {ANSWER_LABEL[g.answer]}</span></div>
                          <p className="t"><Explain text={g.question.t} /></p>
                          <p><strong>Action:</strong> {g.question.a}</p>
                          <p className="r">Reference: {g.question.r}. {dsptLabel(g.question.id)}</p>
                          {state.evidence[g.question.id] && <p className="r">Evidence: {state.evidence[g.question.id]}</p>}
                          <AskSupplier gap={g} state={state} toast={setToast} />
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
              <Progress state={state} baseline={baseline} onSave={saveSnapshot} onDelete={deleteSnapshot} onPick={setCompareId} />
              <section className="panel" aria-labelledby="h-next">
                <h2 id="h-next">Official sources</h2>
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
          ) : <Home state={state} result={result} firstOpen={firstOpen} />}

        <footer className="foot">
          <p className="contact-line">If you need further help with readiness against cyber attack, contact us. Phone: <a href="tel:+447936954484">+44 7936 954484</a>. Email: <a href="mailto:contact@kjelili.com">contact@kjelili.com</a>.</p>
          <p>Independent self-assessment aid. Not Cyber Essentials certification, and not affiliated with the NHS, NCSC or IASME. <a href="#privacy">Privacy</a>. <a href="#accessibility">Accessibility</a>.</p>
        </footer>
      </div>

      <nav className="tabbar" aria-label="Main">
        {nav.filter((n) => n[2]).map(([r, , short, ic]) => (
          <a key={r} href={r === 'home' ? '#' : `#${r}`} aria-current={current(r)}><Icon name={ic} size={22} /><span>{short}</span></a>
        ))}
      </nav>

      {!state.onboarded && <Welcome state={state} setState={setState} />}
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
      <dialog ref={resetRef} aria-labelledby="dlg-h" className="dlg">
        <h2 id="dlg-h">Start again?</h2>
        <p>Starting a reassessment? Keep your saved snapshots so you can compare. You can't undo this unless you saved to a file.</p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => { setState((s) => ({ ...emptyState(), snapshots: s.snapshots, drill: s.drill, contacts: s.contacts, domain: s.domain, assets: s.assets, itEmail: s.itEmail, onboarded: true, meta: { ...emptyState().meta, name: s.meta.name } })); resetRef.current?.close(); setToast('Answers cleared. Your snapshots are kept.') }}>Clear answers, keep snapshots</button>
          <button type="button" className="btn danger" onClick={() => { setState({ ...emptyState(), onboarded: true }); resetRef.current?.close(); setToast('Everything cleared.') }}>Clear everything</button>
          <button type="button" className="btn secondary" onClick={() => resetRef.current?.close()}>Cancel</button>
        </div>
      </dialog>
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  )
}

function Home({ state, result: r, firstOpen }: { state: State; result: Result; firstOpen: number }) {
  const all = pct(r.all)
  const b = band(all, r.criticalGaps.all)
  const started = r.answered > 0
  const next = firstOpen >= 0 ? firstOpen + 1 : null
  const lastOpen = state.lastSec > 0 && SECTIONS[state.lastSec - 1]?.qs.some((q) => !state.answers[q.id])
  const resume = lastOpen ? state.lastSec : next ?? 1
  const quickLeft = CRITICAL.filter((q) => !state.answers[q.id]).length
  const top = r.gaps.slice(0, 3)
  const today = localDate()
  const unsupported = state.assets.filter((a) => statusOf(a, today).status === 'unsupported').reduce((n, a) => n + Math.max(1, a.qty), 0)
  return (
    <main id="main" className="wrap home" tabIndex={-1}>
      <h1 className="vh">PracticeSecure Check home</h1>
      <section className={`hero-panel${started ? '' : ' fresh'}`} aria-labelledby="h-ready">
        <ShieldGauge value={all} />
        <div className="hero-copy">
          <h2 id="h-ready">{state.meta.name || 'Your practice'}</h2>
          {started ? (
            <>
              <p className="big-score"><span className="num">{all === null ? '–' : all}</span><span className="pc">%</span> <span className="lbl">ready</span></p>
              <p className="status">
                {r.criticalGaps.all === 0 && <span className={`band b-${b.key}`}>{b.label}</span>}
                <span>{r.answered} of {TOTAL_QUESTIONS} answered</span>
                {r.criticalGaps.all > 0 && <span className="p1">{r.criticalGaps.all} Priority 1 gap{r.criticalGaps.all > 1 ? 's' : ''}</span>}
              </p>
            </>
          ) : (
            <p className="lede">See how ready you are for Cyber Essentials and the DSPT. {TOTAL_QUESTIONS} plain-English questions take about 15 minutes, or start with the {CRITICAL.length} that matter most. Nothing leaves this browser.</p>
          )}
          {started && next && <p className="welcome-back">Welcome back. {resume !== next ? `You were last on ${SHORT[SECTIONS[resume - 1].id]}.` : 'Pick up where you left off.'}</p>}
          <div className="hero-actions">
            <a className="btn on-dark" href={!started ? '#check/1' : next ? `#check/${resume}` : '#plan'}>
              {!started ? 'Start the full check' : next ? `Continue: ${SHORT[SECTIONS[resume - 1].id]}` : 'See your action plan'}<Icon name="arrowR" size={20} />
            </a>
            {quickLeft > 0 && <a className="btn on-dark-2" href="#quick">{started ? `Priority 1 questions (${quickLeft} left)` : `Quick start: ${CRITICAL.length} key questions`}</a>}
          </div>
        </div>
      </section>

      <div className="home-grid">
        <section className="panel" aria-labelledby="h-areas">
          <h2 id="h-areas">Areas</h2>
          <ol className="areas">
            {r.sections.map((s, i) => {
              const p = pct(s)
              const n = s.section.qs.length
              return (
                <li key={s.section.id}>
                  <a href={`#check/${i + 1}`}>
                    <span className={`ring ${s.answered === n ? 'full' : s.answered ? 'part' : ''}`} style={{ ['--p' as string]: `${(s.answered / n) * 100}%` }} aria-hidden="true">{s.answered === n ? <Icon name="done" size={14} /> : i + 1}</span>
                    <span className="a-t">{s.section.title}<span className="a-s">{s.answered} of {n} answered{s.gaps ? `, ${s.gaps} gap${s.gaps > 1 ? 's' : ''}` : ''}</span></span>
                    <span className="a-p" style={{ color: colourFor(p, 0) }}>{p === null ? '' : `${p}%`}</span>
                  </a>
                </li>
              )
            })}
          </ol>
        </section>

        <div className="stack">
          <section className="panel" aria-labelledby="h-first">
            <h2 id="h-first">Fix first</h2>
            {top.length === 0 ? <p className="empty">{started ? 'No gaps among your answers yet.' : 'Your most important gaps will show here as you answer.'}</p> : (
              <ul className="first">
                {top.map((g) => <li key={g.question.id}><span className={`pri p${g.priority}`}>P{g.priority}</span><span>{g.question.t}</span></li>)}
              </ul>
            )}
            {top.length > 0 && <a className="more-link" href="#plan">All {r.gaps.length} gaps and your PDF plan</a>}
          </section>

          <section className="panel" aria-labelledby="h-tools">
            <h2 id="h-tools">Tools</h2>
            <ToolLinks state={state} unsupported={unsupported} />
          </section>
        </div>
      </div>
    </main>
  )
}

function ToolLinks({ state, unsupported }: { state: State; unsupported: number }) {
  const drillDone = Object.keys(state.drill.notes).length > 0 || !!state.drill.attendees.trim()
  return (
    <ul className="tools">
      <li><a href="#email"><span className="t-ic"><Icon name="mail" /></span><span><strong>Email spoofing check</strong><span className="t-s">{state.domain ? `Last checked: ${state.domain}` : 'Can someone send email as your practice?'}</span></span></a></li>
      <li><a href="#drill"><span className="t-ic"><Icon name="drill" /></span><span><strong>Outage drill</strong><span className="t-s">{drillDone ? `Exercise dated ${state.drill.date}` : 'Practise a day without your clinical system'}</span></span></a></li>
      <li><a href="#assets"><span className="t-ic"><Icon name="assets" /></span><span><strong>Asset register</strong><span className={`t-s${unsupported ? ' warn' : ''}`}>{state.assets.length === 0 ? 'Find software that is out of support' : unsupported ? `${unsupported} out of support` : `${state.assets.length} item${state.assets.length > 1 ? 's' : ''} listed, all supported`}</span></span></a></li>
    </ul>
  )
}

function Tools({ state }: { state: State }) {
  const today = localDate()
  const unsupported = state.assets.filter((a) => statusOf(a, today).status === 'unsupported').reduce((n, a) => n + Math.max(1, a.qty), 0)
  return (
    <main id="main" className="wrap" tabIndex={-1}>
      <h1 className="page-h">Tools</h1>
      <p className="sub">Each tool produces evidence you can keep for Cyber Essentials and the DSPT.</p>
      <section className="panel"><ToolLinks state={state} unsupported={unsupported} /></section>
    </main>
  )
}

function Check({ sec, state, result, setAnswer, setEvidence }: { sec: number; state: State; result: Result; setAnswer: (id: string, a: Answer) => void; setEvidence: (id: string, v: string) => void }) {
  const s = SECTIONS[sec - 1]
  const sr = result.sections[sec - 1]
  const prev = sec > 1 ? sec - 1 : null
  const next = sec < SECTIONS.length ? sec + 1 : null
  return (
    <main id="main" className="wrap check" tabIndex={-1}>
      <div className="steps-wrap">
        <p className="overall" role="status" aria-live="polite"><span>{result.answered} of {TOTAL_QUESTIONS} answered</span><span className="bar" aria-hidden="true"><span style={{ width: `${(result.answered / TOTAL_QUESTIONS) * 100}%` }} /></span></p>
        <nav className="secsteps" aria-label="Sections">
          {SECTIONS.map((x, i) => {
            const rs = result.sections[i]
            const full = rs.answered === x.qs.length
            return (
              <a key={x.id} href={`#check/${i + 1}`} aria-current={i + 1 === sec ? 'step' : undefined} className={full ? 'full' : rs.answered ? 'part' : ''}>
                <span className="n" aria-hidden="true">{full ? <Icon name="done" size={13} /> : i + 1}</span>
                <span className="l">{SHORT[x.id]}</span>
              </a>
            )
          })}
        </nav>
      </div>

      <header className="sec-head">
        <p className="sec-n">Section {sec} of {SECTIONS.length}. <span className={`tag ${s.fw}`}>{frameworkName(s.fw)}</span></p>
        <h1 className="page-h">{s.title}</h1>
        <p className="sub">{s.intro}</p>
        {sec === 1 && <p className="notice">Answer for <strong>everything the practice is responsible for</strong>: desktops, laptops, phones and tablets used for practice work (including personally owned ones), servers, routers and cloud services. Choose <em>Not sure</em> rather than guessing. It counts as a gap so it gets checked.</p>}
      </header>

      <div className="qs">
        {s.qs.map((q, i) => <QuestionCard key={q.id} q={q} n={i + 1} state={state} setAnswer={setAnswer} setEvidence={setEvidence} />)}
      </div>

      <nav className="pager" aria-label="Section navigation">
        {prev ? <a className="btn secondary" href={`#check/${prev}`}><Icon name="arrowL" size={20} />{SHORT[SECTIONS[prev - 1].id]}</a> : <span />}
        <span className="pager-n">{sr.answered} of {s.qs.length} answered here</span>
        {next ? <a className="btn" href={`#check/${next}`}>Next: {SHORT[SECTIONS[next - 1].id]}<Icon name="arrowR" size={20} /></a>
          : <a className="btn" href="#plan">See your action plan<Icon name="arrowR" size={20} /></a>}
      </nav>
    </main>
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
    <section className="panel" id="results" aria-labelledby="h-results" tabIndex={-1}>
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
                  {r.criticalGaps.all === 0 && <span className={`band b-${b.key}`}>{b.label}</span>}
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
    <section className="panel" id="track" aria-labelledby="h-track">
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

type Q = (typeof SECTIONS)[number]['qs'][number]
function QuestionCard({ q, n, state, setAnswer, setEvidence, where }: { q: Q; n: number; state: State; setAnswer: (id: string, a: Answer) => void; setEvidence: (id: string, v: string) => void; where?: string }) {
  const a = state.answers[q.id]
  return (
    <fieldset className={`q${a ? ` a-${a}` : ''}`}>
      <legend className="q-text"><span className="q-n" aria-hidden="true">{n}</span><span><Explain text={q.t} />{q.w === 'critical' && <span className="crit">Priority 1</span>}</span></legend>
      {where && <p className="q-where">{where}</p>}
      {q.h && <p className="q-help"><Explain text={q.h} /></p>}
      <div className="opts">
        {OPTIONS.map((o) => (
          <label key={o} className={`o-${o}`}>
            <input type="radio" name={q.id} value={o} checked={a === o} onChange={() => setAnswer(q.id, o)} />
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
  )
}

function Quick({ state, setAnswer, setEvidence }: { state: State; setAnswer: (id: string, a: Answer) => void; setEvidence: (id: string, v: string) => void }) {
  const done = CRITICAL.filter((q) => state.answers[q.id]).length
  const sectionOf = (id: string) => SECTIONS.find((s) => s.qs.some((q) => q.id === id))!
  return (
    <main id="main" className="wrap check" tabIndex={-1}>
      <header className="sec-head">
        <p className="sec-n">Quick start</p>
        <h1 className="page-h">The {CRITICAL.length} questions that matter most</h1>
        <p className="sub">Each of these is an automatic fail for Cyber Essentials or a mandatory DSPT item. Answer these first, then do the full check when you have 15 minutes.</p>
        <p className="overall" role="status" aria-live="polite"><span>{done} of {CRITICAL.length} answered</span><span className="bar" aria-hidden="true"><span style={{ width: `${(done / CRITICAL.length) * 100}%` }} /></span></p>
      </header>
      <div className="qs">
        {CRITICAL.map((q, i) => <QuestionCard key={q.id} q={q} n={i + 1} state={state} setAnswer={setAnswer} setEvidence={setEvidence} where={sectionOf(q.id).title} />)}
      </div>
      <nav className="pager" aria-label="Next steps">
        <a className="btn secondary" href="#check/1">Do the full check</a>
        <a className="btn" href="#plan">See your action plan<Icon name="arrowR" size={20} /></a>
      </nav>
    </main>
  )
}

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}
const asText = (m: Message) => `Subject: ${m.subject}\n\n${m.body}\n`

function SupplierPanel({ state, gaps, setEmail, toast }: { state: State; gaps: Gap[]; setEmail: (v: string) => void; toast: (m: string) => void }) {
  const p1 = gaps.filter((g) => g.priority === 1)
  const [scope, setScope] = useState<'p1' | 'all'>(p1.length ? 'p1' : 'all')
  const chosen = scope === 'p1' ? p1 : gaps
  const m = supplierEmail(chosen, state.meta.name, state.meta.by)
  const href = mailto(state.itEmail, m)
  const bad = state.itEmail.trim() !== '' && !validEmail(state.itEmail)
  return (
    <section className="panel supplier" aria-labelledby="h-sup">
      <h2 id="h-sup">Send your gaps to your IT supplier</h2>
      <p className="sub">Most fixes are done by your IT supplier or your ICB's GP IT service. We'll write the email; you send it from your own email app.</p>
      <div className="sup-row">
        <div>
          <label className="f" htmlFor="supEmail">IT supplier's email (optional)</label>
          <input id="supEmail" type="email" value={state.itEmail} maxLength={120} autoComplete="off" placeholder="servicedesk@yourITcompany.co.uk" onChange={(e) => setEmail(e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad ? 'supErr' : undefined} />
          {bad && <p className="err" id="supErr">Check this email address.</p>}
        </div>
        {p1.length > 0 && p1.length < gaps.length && (
          <fieldset className="seg">
            <legend className="f">Which gaps?</legend>
            <label><input type="radio" name="scope" checked={scope === 'p1'} onChange={() => setScope('p1')} /><span>Priority 1 ({p1.length})</span></label>
            <label><input type="radio" name="scope" checked={scope === 'all'} onChange={() => setScope('all')} /><span>All ({gaps.length})</span></label>
          </fieldset>
        )}
      </div>
      <div className="actions">
        {href ? <a className="btn" href={href}><Icon name="mail" size={20} />Email {chosen.length === 1 ? 'this gap' : `${chosen.length} gaps`} to your IT supplier</a>
          : <button type="button" className="btn" onClick={async () => toast((await copyText(asText(m))) ? 'Email copied. Paste it into a new email to your IT supplier.' : "Copying isn't available here. Use Download instead.")}><Icon name="mail" size={20} />Copy the email ({chosen.length} gaps)</button>}
        <button type="button" className="btn secondary" onClick={() => {
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([asText(m).replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' })); a.download = 'email-to-it-supplier.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
          toast('Email downloaded as a text file.')
        }}><Icon name="down" size={20} />Download as text</button>
      </div>
      {!href && <p className="hint">This email is too long to open in an email app directly, so copy or download it instead.</p>}
    </section>
  )
}

function AskSupplier({ gap, state, toast }: { gap: Gap; state: State; toast: (m: string) => void }) {
  const m = supplierEmail([gap], state.meta.name, state.meta.by)
  const href = mailto(state.itEmail, m)
  return href
    ? <a className="ask" href={href}><Icon name="mail" size={18} />Ask your IT supplier</a>
    : <button type="button" className="ask" onClick={async () => toast((await copyText(asText(m))) ? 'Email copied.' : "Copying isn't available here.")}><Icon name="mail" size={18} />Copy an email to your IT supplier</button>
}

function Welcome({ state, setState }: { state: State; setState: (fn: (s: State) => State) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [step, setStep] = useState(0)
  const headRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  useEffect(() => { headRef.current?.focus() }, [step])
  const finish = (to?: string) => {
    ref.current?.close()
    setState((s) => ({ ...s, onboarded: true }))
    if (to) location.hash = to
  }
  const steps = [
    {
      h: 'Know where your practice stands',
      body: <>
        <p>PracticeSecure Check helps GP practices get ready for <strong>Cyber Essentials</strong> and the <strong>Data Security and Protection Toolkit</strong>.</p>
        <ul className="w-list">
          <li><Icon name="check" size={20} /><span>A readiness check in plain English</span></li>
          <li><Icon name="plan" size={20} /><span>An action plan you can send to your IT supplier</span></li>
          <li><Icon name="tools" size={20} /><span>Tools that produce evidence: email check, outage drill, asset register</span></li>
        </ul>
      </>,
    },
    {
      h: 'Your answers stay with you',
      body: <>
        <ul className="w-list">
          <li><Icon name="done" size={20} /><span>Everything is kept in this browser. There's no account and nothing is uploaded.</span></li>
          <li><Icon name="file" size={20} /><span>Save a file at any time to back up or move to another computer.</span></li>
          <li><Icon name="alert" size={20} /><span>It's a self-assessment aid, not certification, and it isn't run by the NHS.</span></li>
        </ul>
      </>,
    },
    {
      h: "Let's get started",
      body: <>
        <label className="f" htmlFor="wName">Practice name (optional)</label>
        <input id="wName" value={state.meta.name} maxLength={200} autoComplete="organization" onChange={(e) => setState((s) => ({ ...s, meta: { ...s.meta, name: e.target.value } }))} />
        <p className="w-choose">How would you like to start?</p>
        <div className="w-choices">
          <button type="button" className="w-choice" onClick={() => finish('#quick')}><strong>Quick start</strong><span>The {CRITICAL.length} questions that matter most. About 5 minutes.</span></button>
          <button type="button" className="w-choice" onClick={() => finish('#check/1')}><strong>Full check</strong><span>All {TOTAL_QUESTIONS} questions, one section at a time. About 15 minutes.</span></button>
        </div>
      </>,
    },
  ]
  const st = steps[step]
  return (
    <dialog ref={ref} className="welcome" aria-labelledby="w-h" onCancel={(e) => { e.preventDefault(); finish() }}>
      <div className="w-top">
        <img src="/logo.svg" width="40" height="40" alt="" />
        <button type="button" className="w-skip" onClick={() => finish()}>Skip</button>
      </div>
      <p className="w-dots"><span className="vh">Step {step + 1} of {steps.length}</span>{steps.map((_, i) => <span key={i} className={i === step ? 'on' : ''} aria-hidden="true" />)}</p>
      <h2 id="w-h" ref={headRef} tabIndex={-1}>{st.h}</h2>
      <div className="w-body">{st.body}</div>
      <div className="w-nav">
        {step > 0 ? <button type="button" className="btn secondary" onClick={() => setStep(step - 1)}>Back</button> : <span />}
        {step < steps.length - 1 ? <button type="button" className="btn" onClick={() => setStep(step + 1)}>Next<Icon name="arrowR" size={20} /></button>
          : <button type="button" className="btn secondary" onClick={() => finish()}>Look around first</button>}
      </div>
    </dialog>
  )
}
