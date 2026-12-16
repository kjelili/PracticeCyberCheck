import { LIFECYCLE_CHECKED, LIFECYCLE_SOURCE, PRODUCTS, PRODUCT_BY_ID } from '../data/lifecycle'
import { MAX_ASSETS, STATUS_LABEL, counts, newAsset, statusOf, type Asset } from '../lib/assets'
import { localDate, type State } from '../lib/storage'

interface Props { state: State; onChange: (a: Asset[]) => void; onPdf: () => void; onCsv: () => void; busy: boolean }
const GROUPS = [...new Set(PRODUCTS.map((p) => p.group))]
const fmt = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) }

export function Assets({ state, onChange, onPdf, onCsv, busy }: Props) {
  const today = localDate()
  const list = state.assets
  const c = counts(list, today)
  const set = (id: string, patch: Partial<Asset>) => onChange(list.map((a) => (a.id === id ? { ...a, ...patch } : a)))
  return (
    <main id="main" className="wrap" tabIndex={-1}>
      <section className="panel" aria-labelledby="h-assets">
        <h1 id="h-assets" className="h1">Is anything out of support?</h1>
        <p>List your computers, servers and main software. The app checks each one against Microsoft's support dates and flags anything that no longer gets security updates. Unsupported software is an automatic fail for Cyber Essentials and a ransomware risk. The list you build is your digital asset register for DSPT 7.1.1 and evidence for 8.1.4.</p>
        <p className="sub">Support dates checked {fmt(LIFECYCLE_CHECKED)} against <a href={LIFECYCLE_SOURCE} rel="noopener noreferrer" target="_blank">Microsoft's lifecycle pages</a>. For anything else, choose "Other" and enter its date from the supplier.</p>
        {list.length > 0 && (
          <div className="scores">
            <div className="score"><div className="n" style={{ color: c.unsupported ? 'var(--red)' : 'var(--green)' }}>{c.unsupported}</div><div className="l">unsupported now</div></div>
            <div className="score"><div className="n" style={{ color: c.soon ? 'var(--amber)' : 'var(--green)' }}>{c.soon}</div><div className="l">support ends within 6 months</div></div>
            <div className="score"><div className="n" style={{ color: 'var(--green)' }}>{c.ok + c.esu}</div><div className="l">supported{c.esu ? ` (${c.esu} on ESU)` : ''}</div></div>
          </div>
        )}
        {c.unsupported > 0 && <p className="notice warn"><strong>{c.unsupported} item{c.unsupported > 1 ? 's are' : ' is'} out of support.</strong> Upgrade, replace or disconnect {c.unsupported > 1 ? 'them' : 'it'} from the internet before you apply for Cyber Essentials, and record the plan in your action plan.</p>}
      </section>

      <section className="panel" aria-labelledby="h-list">
        <h2 id="h-list">Devices and software</h2>
        {list.length === 0 && <p className="sub">Nothing listed yet. Start with each PC and laptop's version of Windows, then servers and Office.</p>}
        <ul className="assets">
          {list.map((a, i) => {
            const st = statusOf(a, today)
            const p = PRODUCT_BY_ID[a.product]
            const n = i + 1
            return (
              <li key={a.id} className={`asset st-${st.status}`}>
                <div className="asset-grid">
                  <div><label className="f" htmlFor={`al-${a.id}`}>Device or item {n}</label><input id={`al-${a.id}`} value={a.label} maxLength={80} placeholder="e.g. Reception PC 1" onChange={(e) => set(a.id, { label: e.target.value })} /></div>
                  <div>
                    <label className="f" htmlFor={`ap-${a.id}`}>Software</label>
                    <select id={`ap-${a.id}`} value={a.product} onChange={(e) => set(a.id, { product: e.target.value, esu: false })}>
                      <option value="">Choose…</option>
                      {GROUPS.map((g) => <optgroup key={g} label={g}>{PRODUCTS.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}
                      <option value="other">Other (enter the date)</option>
                    </select>
                  </div>
                  <div><label className="f" htmlFor={`ao-${a.id}`}>Owner</label><input id={`ao-${a.id}`} value={a.owner} maxLength={80} onChange={(e) => set(a.id, { owner: e.target.value })} /></div>
                  <div className="qty"><label className="f" htmlFor={`aq-${a.id}`}>How many</label><input id={`aq-${a.id}`} type="number" min={1} max={999} value={a.qty} onChange={(e) => set(a.id, { qty: Math.min(999, Math.max(1, Math.floor(Number(e.target.value) || 1))) })} /></div>
                  {a.product === 'other' && (
                    <>
                      <div><label className="f" htmlFor={`an-${a.id}`}>Software name and version</label><input id={`an-${a.id}`} value={a.otherName} maxLength={80} onChange={(e) => set(a.id, { otherName: e.target.value })} /></div>
                      <div><label className="f" htmlFor={`ad-${a.id}`}>Support ends (from supplier)</label><input id={`ad-${a.id}`} type="date" value={a.otherEnd} onChange={(e) => set(a.id, { otherEnd: e.target.value })} /></div>
                    </>
                  )}
                </div>
                <div className="asset-foot">
                  <span className={`fd-badge fd-${st.status === 'unsupported' ? 'bad' : st.status === 'soon' ? 'warn' : st.status === 'unknown' ? 'info' : 'good'}`}>{STATUS_LABEL[st.status]}</span>
                  <span className="hint">
                    {st.days !== null && st.days < 0 && `Support ended ${fmt(p?.end ?? a.otherEnd)}.`}
                    {st.days !== null && st.days >= 0 && `Support ends ${fmt(p?.end ?? a.otherEnd)} (${st.days} days).`}
                    {p && p.end === null && 'No fixed end date while kept updated.'}
                    {p?.note && ` ${p.note}`}
                  </span>
                  {p?.esu && (st.days ?? 1) < 0 && <label className="inl"><input type="checkbox" checked={a.esu} onChange={(e) => set(a.id, { esu: e.target.checked })} /> Enrolled in paid Extended Security Updates</label>}
                  <button type="button" className="link danger" onClick={() => onChange(list.filter((x) => x.id !== a.id))} aria-label={`Remove device or item ${n}`}>Remove</button>
                </div>
              </li>
            )
          })}
        </ul>
        <div className="actions">
          <button type="button" className="btn secondary" disabled={list.length >= MAX_ASSETS} onClick={() => onChange([...list, newAsset()])}>+ Add a device or software</button>
          {list.length > 0 && <>
            <button type="button" className="btn" disabled={busy} onClick={onPdf}>Download asset register (PDF)</button>
            <button type="button" className="btn secondary" onClick={onCsv}>Download as spreadsheet (CSV)</button>
          </>}
        </div>
      </section>
    </main>
  )
}
