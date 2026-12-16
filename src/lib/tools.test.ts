import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS } from '../data/questions'
import { THREATS, exposure } from '../data/threats'
import { INJECTS } from '../data/drill'
import { TOOL_COVERAGE, uncoveredMandatory } from '../data/evidence'
import { DSPT_BY_REF } from '../data/dsptItems'
import { assessDmarc, assessMtaSts, assessSpf, checkDomain, findMistakes, headline, normaliseDomain, overall, txtValue } from './dns'
import { buildContactsCard, buildDrillRecord, drillFileName } from './drillPdf'
import { emptyState, fromFile, sanitise, toFile } from './storage'

const IDS = new Set(ALL_QUESTIONS.map((q) => q.id))
const CRIT = new Set(ALL_QUESTIONS.filter((q) => q.w === 'critical').map((q) => q.id))

describe('threat lens', () => {
  it('only references real questions and every threat cites an https source', () => {
    for (const t of THREATS) { for (const q of t.qs) expect(IDS.has(q), `${t.id}:${q}`).toBe(true); expect(t.src.url).toMatch(/^https:\/\//) }
  })
  it('grades exposure', () => {
    const t = THREATS.find((x) => x.id === 'ransomware')!
    expect(exposure(t, {}, CRIT).level).toBe('unknown')
    expect(exposure(t, Object.fromEntries(t.qs.map((q) => [q, 'yes'])), CRIT).level).toBe('protected')
    expect(exposure(t, { su1: 'yes', d3b: 'partly' }, CRIT).level).toBe('partly')
    expect(exposure(t, { su2: 'no' }, CRIT).level).toBe('exposed') // su2 is Priority 1
    expect(exposure(t, { su2: 'partly' }, CRIT).level).toBe('partly')
  })
})

describe('domain checks', () => {
  it('normalises input', () => {
    expect(normaliseDomain('https://www.Riverside-Surgery.co.uk/contact?x=1')).toBe('riverside-surgery.co.uk')
    expect(normaliseDomain('admin@practice.nhs.uk')).toBe('practice.nhs.uk')
    expect(normaliseDomain('not a domain')).toBeNull()
    expect(normaliseDomain('localhost')).toBeNull()
    expect(normaliseDomain('a..b.com')).toBeNull()
  })
  it('joins quoted TXT chunks', () => expect(txtValue('"v=spf1 include:a.com " "-all"')).toBe('v=spf1 include:a.com -all'))
  it('grades SPF', () => {
    expect(assessSpf([], true).level).toBe('bad')
    expect(assessSpf(['v=spf1 -all', 'v=spf1 ~all'], true).level).toBe('bad')
    expect(assessSpf(['v=spf1 include:x +all'], true).level).toBe('bad')
    expect(assessSpf(['v=spf1 include:x ~all'], true).level).toBe('warn')
    expect(assessSpf(['v=spf1 include:x -all', 'google-site-verification=abc'], true).level).toBe('good')
  })
  it('grades DMARC', () => {
    expect(assessDmarc([]).level).toBe('bad')
    expect(assessDmarc(['v=DMARC1; p=none; rua=mailto:a@b.com'])).toMatchObject({ level: 'warn', stage: 1 })
    expect(assessDmarc(['v=DMARC1; p=none;'])).toMatchObject({ level: 'bad' })
    expect(assessDmarc(['v=DMARC1; p=quarantine; rua=mailto:a@b.com']).level).toBe('warn')
    expect(assessDmarc(['v=DMARC1; p=reject; pct=50; rua=mailto:a@b.com']).level).toBe('warn')
    expect(assessDmarc(['v=DMARC1; p=reject']).level).toBe('warn')
    expect(assessDmarc(['v=DMARC1; p=reject; rua=mailto:a@b.com']).level).toBe('good')
  })
  it('grades MTA-STS by whether the domain receives mail', () => {
    expect(assessMtaSts(['v=STSv1; id=1'], true).level).toBe('good')
    expect(assessMtaSts([], true).level).toBe('warn')
    expect(assessMtaSts([], false).level).toBe('info')
  })
  const fake = (records: Record<string, { Status?: number; AD?: boolean; Answer?: { name: string; type: number; data: string }[] }>) =>
    (async (url: string) => {
      const u = new URL(url); const key = `${u.searchParams.get('name')}|${u.searchParams.get('type')}`
      const r = records[key] ?? { Status: 0, Answer: [] }
      return new Response(JSON.stringify({ Status: 0, ...r }), { headers: { 'content-type': 'application/dns-json' } })
    }) as unknown as typeof fetch
  it('checks a well-configured domain end to end', async () => {
    const r = await checkDomain('good.example', fake({
      'good.example|MX': { AD: true, Answer: [{ name: 'good.example', type: 15, data: '10 mx.good.example.' }] },
      'good.example|TXT': { AD: true, Answer: [{ name: 'good.example', type: 16, data: '"v=spf1 mx -all"' }] },
      '_dmarc.good.example|TXT': { AD: true, Answer: [{ name: '_dmarc.good.example', type: 16, data: '"v=DMARC1; p=reject; rua=mailto:d@good.example"' }] },
      '_mta-sts.good.example|TXT': { Answer: [{ name: '_mta-sts.good.example', type: 16, data: '"v=STSv1; id=20260101"' }] },
    }))
    expect(overall(r)).toBe('good')
    expect(r.dnssec).toBe(true)
  })
  it('flags an unprotected domain and a missing one', async () => {
    expect(overall(await checkDomain('bare.example', fake({})))).toBe('bad')
    await expect(checkDomain('nope.example', fake({ 'nope.example|MX': { Status: 3 }, 'nope.example|TXT': { Status: 3 } }))).rejects.toThrow(/does not exist/)
  })
  it('falls back to the second resolver', async () => {
    let calls = 0
    const f = (async (url: string) => { calls++; if (url.includes('cloudflare')) throw new Error('blocked'); return new Response('{"Status":0,"Answer":[]}') }) as unknown as typeof fetch
    await checkDomain('x.example', f)
    expect(calls).toBe(8)
  })
})

describe('outage drill', () => {
  it('has five updates with questions and good practice', () => {
    expect(INJECTS).toHaveLength(5)
    for (const i of INJECTS) { expect(i.questions.length).toBeGreaterThan(1); expect(i.goodPractice.length).toBeGreaterThan(1) }
  })
  it('tool coverage refers to real mandatory or optional GP items, and removes them from the uncovered list', () => {
    for (const ref of Object.keys(TOOL_COVERAGE)) expect(DSPT_BY_REF[ref]).toBeDefined()
    expect(uncoveredMandatory().map((i) => i.ref)).not.toContain('7.3.2')
  })
  it('builds the exercise record and contacts card', () => {
    const s = emptyState(); s.meta.name = 'Riverside Surgery'; s.drill.date = '2026-12-15'
    s.drill.notes.i1 = 'Practice manager leads; call GP IT on the printed card'; s.drill.gaps.i2 = true
    s.drill.actions = 'Print appointment lists nightly – reception lead – from 1 Feb'
    s.contacts.gpit = '0191 000 0000 (ref ICB-123)'
    expect(buildDrillRecord(s).getNumberOfPages()).toBeGreaterThanOrEqual(1)
    expect(buildContactsCard(s).getNumberOfPages()).toBe(1)
    expect(drillFileName(s, 'exercise')).toBe('bcp-exercise-riverside-surgery-2026-12-15.pdf')
  })
  it('sanitises drill, contacts and domain, and round-trips them', () => {
    const s = sanitise({ drill: { date: 'bad', notes: { i1: 'ok', evil: 'x' }, gaps: { i2: 1, zz: 1 }, actions: 'a'.repeat(5000) }, contacts: { gpit: '0191', hack: 'x' }, domain: 'example.com' })
    expect(Object.keys(s.drill.notes)).toEqual(['i1'])
    expect(s.drill.gaps).toEqual({ i2: true })
    expect(s.drill.actions).toHaveLength(2000)
    expect(s.contacts).toEqual({ gpit: '0191' })
    const full = { ...s, answers: { fw1: 'yes' as const } }
    expect(fromFile(toFile(full))).toEqual(full)
  })
})

describe('record mistakes and staged guidance', () => {
  const d = 'kjelili.com'
  it('spots a DMARC value on the main domain (the real-world mix-up)', () => {
    const m = findMistakes(['v=DMARC1; p=none; rua=mailto:dmarc@kjelili.com'], ['v=DMARC1; p=none;'], d)
    expect(m.map((x) => x.id)).toContain('misplaced-dmarc')
  })
  it('spots SPF on the _dmarc name, curly quotes and typos', () => {
    expect(findMistakes([], ['v=spf1 mx -all'], d).map((x) => x.id)).toContain('misplaced-spf')
    expect(findMistakes(['“v=spf1 mx -all”'], [], d).map((x) => x.id)).toContain('smart-quotes')
    expect(findMistakes(['v=spf 1 mx -all'], [], d).map((x) => x.id)).toContain('spf-typo')
    expect(findMistakes([], ['v=DMARC 1; p=none'], d).map((x) => x.id)).toContain('dmarc-typo')
    expect(findMistakes([], ['v=DMARC1; p=none rua=mailto:a@kjelili.com'], d).map((x) => x.id)).toContain('dmarc-semicolons')
  })
  it('checks the reporting address', () => {
    expect(findMistakes([], ['v=DMARC1; p=none; rua=dmarc@kjelili.com'], d).map((x) => x.id)).toContain('rua-format')
    expect(findMistakes([], ['v=DMARC1; p=none; rua=mailto:me@gmail.com'], d).map((x) => x.id)).toContain('rua-external')
    expect(findMistakes(['v=spf1 +a +mx +ip4:38.92.48.74 ~all'], ['v=DMARC1; p=none; rua=mailto:dmarc@kjelili.com'], d)).toEqual([])
  })
  const rep = (findings: Parameters<typeof overall>[0]['findings']) => ({ domain: d, findings, dnssec: false, checkedAt: '' })
  it('gives a staged headline instead of a flat "not protected"', () => {
    const step1 = rep([assessSpf(['v=spf1 mx ~all'], true), assessDmarc(['v=DMARC1; p=none; rua=mailto:dmarc@kjelili.com']), assessMtaSts([], true)])
    expect(headline(step1)).toMatchObject({ level: 'warn' })
    expect(headline(step1).text).toMatch(/Step 1 of 3/)
    const step2 = rep([assessSpf(['v=spf1 mx -all'], true), assessDmarc(['v=DMARC1; p=quarantine; rua=mailto:dmarc@kjelili.com'])])
    expect(headline(step2).text).toMatch(/Step 2 of 3/)
    const done = rep([assessSpf(['v=spf1 mx -all'], true), assessDmarc(['v=DMARC1; p=reject; rua=mailto:dmarc@kjelili.com'])])
    expect(headline(done).level).toBe('good')
    const broken = rep([...findMistakes(['v=DMARC1; p=none'], [], d), assessSpf(['v=DMARC1; p=none'], true), assessDmarc([])])
    expect(headline(broken).text).toMatch(/Fix the record mistake/)
  })
})

