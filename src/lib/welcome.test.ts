import { describe, expect, it } from 'vitest'
import { split } from '../data/glossary'
import { mailto, supplierEmail } from './supplier'
import { compute } from './scoring'
import { sanitise } from './storage'

describe('explain jargon', () => {
  it('marks the first mention of each term only, keeping the text intact', () => {
    const t = 'Is MFA on for all cloud services? MFA again.'
    const parts = split(t)
    expect(parts.map((p) => p.text).join('')).toBe(t)
    expect(parts.filter((p) => 'term' in p).map((p) => p.text)).toEqual(['MFA', 'cloud services'])
  })
  it('matches whole words, any case, longest first', () => {
    expect(split('Turn on multi-factor authentication').some((p) => 'term' in p && p.text === 'multi-factor authentication')).toBe(true)
    expect(split('An SPFX file').some((p) => 'term' in p)).toBe(false)
    expect(split('anti-malware software').filter((p) => 'term' in p).map((p) => p.text)).toEqual(['anti-malware'])
  })
})

describe('email to the IT supplier', () => {
  const r = compute({ ua1: 'no', fw1: 'partly' } as never)
  it('writes one email per gap and a combined one in priority order', () => {
    const one = supplierEmail([r.gaps[0]], 'Riverside Surgery', 'Sam Jones')
    expect(one.subject).toMatch(/^Cyber security: help needed with/)
    expect(one.body).toContain('at Riverside Surgery')
    expect(one.body).toContain("What's needed:")
    expect(one.body.trim().endsWith('Riverside Surgery')).toBe(true)
    const all = supplierEmail(r.gaps, '', '')
    expect(all.subject).toBe(`Cyber security: ${r.gaps.length} items to fix at our practice`)
    expect(all.body).toMatch(/1\. [\s\S]*2\. /)
    expect(all.body).toContain('[your name]')
  })
  it('only addresses valid emails and refuses links that are too long', () => {
    const m = supplierEmail([r.gaps[0]], 'X', 'Y')
    expect(mailto('it@example.co.uk', m)).toMatch(/^mailto:it@example\.co\.uk\?subject=/)
    expect(mailto('bad?cc=evil@x.com', m)).toMatch(/^mailto:\?subject=/)
    expect(mailto('a@b.co', { subject: 's', body: 'x'.repeat(3000) })).toBe('')
  })
})

describe('new stored settings', () => {
  it('sanitises the welcome flag, IT email and last section', () => {
    const s = sanitise({ onboarded: true, itEmail: 'servicedesk@it.co.uk', lastSec: 3 })
    expect([s.onboarded, s.itEmail, s.lastSec]).toEqual([true, 'servicedesk@it.co.uk', 3])
    const bad = sanitise({ onboarded: 'yes', itEmail: 'nope', lastSec: 99 })
    expect([bad.onboarded, bad.itEmail, bad.lastSec]).toEqual([false, '', 0])
  })
})
