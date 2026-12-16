import { describe, expect, it } from 'vitest'
import { counts, newAsset, sanitiseAssets, statusOf, toCsv, type Asset } from './assets'

const a = (p: Partial<Asset>): Asset => ({ ...newAsset(), ...p })
const T = '2026-12-16'

describe('asset register', () => {
  it('flags unsupported, ending soon and supported software', () => {
    expect(statusOf(a({ product: 'win10-22h2' }), T).status).toBe('unsupported')
    expect(statusOf(a({ product: 'srv2016' }), T)).toEqual({ status: 'soon', days: 27 })
    expect(statusOf(a({ product: 'srv2022' }), T).status).toBe('ok')
    expect(statusOf(a({ product: 'm365' }), T)).toEqual({ status: 'ok', days: null })
    expect(statusOf(a({ product: '' }), T).status).toBe('unknown')
  })
  it('treats ESU enrolment as supported only where ESU exists', () => {
    expect(statusOf(a({ product: 'win10-22h2', esu: true }), T).status).toBe('esu')
    expect(statusOf(a({ product: 'office-2016', esu: true }), T).status).toBe('unsupported')
  })
  it('handles other software with a supplier date', () => {
    expect(statusOf(a({ product: 'other', otherEnd: '2026-12-01' }), T).status).toBe('unsupported')
    expect(statusOf(a({ product: 'other', otherEnd: '' }), T).status).toBe('unknown')
  })
  it('counts by quantity', () => {
    expect(counts([a({ product: 'win10-22h2', qty: 6 }), a({ product: 'srv2022' })], T)).toMatchObject({ unsupported: 6, ok: 1 })
  })
  it('sanitises stored data', () => {
    const out = sanitiseAssets([{ id: 'abcd1234', product: 'nope', qty: 5000, otherEnd: '2026-02-30', label: 'x'.repeat(200) }, { id: '<script>' }, 7])
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ product: '', qty: 999, otherEnd: '' })
    expect(out[0].label).toHaveLength(80)
  })
  it('writes CSV with unsupported first and blocks formula injection', () => {
    const csv = toCsv([a({ label: 'Server', product: 'srv2022' }), a({ label: '=HYPERLINK("x")', product: 'win7' })], T)
    const lines = csv.trim().split('\r\n')
    expect(lines[0]).toMatch(/^Device or item,Software/)
    expect(lines[1]).toMatch(/^"'=HYPERLINK\(""x""\)",Windows 7,1,,2020-01-14,Unsupported/)
    expect(lines[2]).toMatch(/^Server,/)
  })
})
