// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import googleXml from './__fixtures__/google.xml?raw'
import microsoftXml from './__fixtures__/microsoft.xml?raw'
import { gzipSync, strToU8, zipSync } from 'fflate'
import { extractXml, nextPolicy, parseReportXml, ptrName, summarise } from './dmarcReport'

const fx = (n: string) => (n === 'google.xml' ? googleXml : microsoftXml)

describe('DMARC aggregate reports', () => {
  it('parses a Google report', () => {
    const r = parseReportXml(fx('google.xml'))
    expect(r).toMatchObject({ org: 'google.com', id: '1234567890', domain: 'kjelili.com', policy: 'none' })
    expect(r.rows).toEqual([
      expect.objectContaining({ ip: '38.92.48.74', count: 12, pass: true }),
      expect.objectContaining({ ip: '203.0.113.9', count: 1, pass: false }),
    ])
  })
  it('parses a namespaced Microsoft report', () => {
    const r = parseReportXml(fx('microsoft.xml'))
    expect(r.org).toBe('Outlook.com')
    expect(r.rows[0]).toMatchObject({ ip: '38.92.48.74', count: 40, pass: true })
  })
  it('rejects things that are not reports', () => {
    expect(() => parseReportXml('<html><body>hi</body></html>')).toThrow(/Not a DMARC/)
    expect(() => parseReportXml('not xml <')).toThrow()
  })
  it('unpacks zip, gzip and plain XML', () => {
    const xml = fx('google.xml')
    expect(extractXml('r.xml', strToU8(xml))).toEqual([xml])
    expect(extractXml('r.xml.gz', gzipSync(strToU8(xml)))).toEqual([xml])
    const zip = zipSync({ 'google.com!kjelili.com!1!2.xml': strToU8(xml), 'readme.txt': strToU8('ignore me') })
    expect(extractXml('google.com!kjelili.com.zip', zip)).toEqual([xml])
  })
  it('refuses oversized files and zip bombs', () => {
    expect(() => extractXml('big.xml', new Uint8Array(11 * 1024 * 1024))).toThrow(/10 MB/)
    const bomb = zipSync({ 'a.xml': new Uint8Array(51 * 1024 * 1024) }, { level: 9 })
    expect(bomb.byteLength).toBeLessThan(10 * 1024 * 1024)
    expect(() => extractXml('bomb.zip', bomb)).toThrow(/50 MB/)
  })
  it('summarises across reports and gives a verdict', () => {
    const s0 = [parseReportXml(fx('google.xml')), parseReportXml(fx('microsoft.xml'))]
    const s = summarise(s0)
    expect(s).toMatchObject({ reports: 2, total: 53, passed: 52, domains: ['kjelili.com'], policy: 'none', verdict: 'early', days: 2 })
    const spread = s0.map((r, i) => ({ ...r, begin: r.begin - i * 20 * 86_400_000 }))
    expect(summarise(spread)).toMatchObject({ verdict: 'ready' })
    expect(s.sources[0]).toMatchObject({ ip: '203.0.113.9', failed: 1 })
    expect(s.reporters.sort()).toEqual(['Outlook.com', 'google.com'])
    const onlyGoogle = summarise([parseReportXml(fx('google.xml'))])
    expect(onlyGoogle.verdict).toBe('review') // 1 of 13 failed = 7.7%
    expect(summarise([]).verdict).toBe('none')
  })
  it('suggests the next policy step', () => {
    expect(nextPolicy('none')).toBe('p=quarantine')
    expect(nextPolicy('quarantine')).toBe('p=reject')
    expect(nextPolicy('reject')).toMatch(/final step/)
  })
  it('looks up IPv4 server names and ignores IPv6', async () => {
    const f = (async (url: string) => { expect(url).toContain('74.48.92.38.in-addr.arpa'); return new Response('{"Answer":[{"type":12,"data":"server.qservers.net."}]}') }) as unknown as typeof fetch
    expect(await ptrName('38.92.48.74', f)).toBe('server.qservers.net')
    expect(await ptrName('2001:db8::1', f)).toBe('')
  })
})
