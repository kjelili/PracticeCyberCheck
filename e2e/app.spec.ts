import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const axe = (page: import('@playwright/test').Page) => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test('home page has no accessibility violations', async ({ page }) => {
  const r = await axe(page).analyze()
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
})

test('home dashboard leads into the check', async ({ page }) => {
  await page.getByRole('link', { name: 'Start the readiness check' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Firewalls and internet gateways' })).toBeVisible()
  await page.getByRole('group', { name: /Is every device that connects/i }).getByText('Yes', { exact: true }).click()
  await page.getByRole('link', { name: /Next: Configuration/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Secure configuration' })).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('1 of 35 answered')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Continue: Firewalls' })).toBeVisible()
  const r = await axe(page).analyze()
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
})

test('answering updates scores, gaps and survives reload', async ({ page }) => {
  await page.goto('/#check/4')
  await page.getByRole('group', { name: /multi-factor authentication/i }).getByText('No', { exact: true }).click()
  await page.goto('/#check/1')
  await page.getByRole('group', { name: /Is every device that connects/i }).getByText('Yes', { exact: true }).click()
  await expect(page.getByText('2 of 35 answered')).toBeVisible()
  const ca = await axe(page).analyze()
  expect(ca.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  await page.goto('/#plan')
  await expect(page.getByText(/1 Priority 1 gap\./)).toBeVisible()
  await page.getByLabel('Owner for action 1').fill('Practice manager')
  await page.reload()
  await expect(page.getByLabel('Owner for action 1')).toHaveValue('Practice manager')
  const r = await axe(page).analyze()
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
})

test('downloads a PDF action plan', async ({ page }) => {
  await page.goto('/#more')
  await page.getByLabel('Practice name').fill('Riverside Surgery')
  await page.goto('/#check/3')
  await page.getByRole('group', { name: /14 days of release/i }).getByText('No', { exact: true }).click()
  await page.goto('/#plan')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF action plan' }).click()])
  expect(dl.suggestedFilename()).toMatch(/^action-plan-riverside-surgery-\d{4}-\d{2}-\d{2}\.pdf$/)
})

test('save to file and reopen', async ({ page }) => {
  await page.goto('/#check/5')
  await page.getByRole('group', { name: /anti-malware software active/i }).getByText('Partly', { exact: true }).click()
  await page.goto('/#more')
  expect((await axe(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save to file' }).click()])
  const path = await dl.path()
  await page.getByRole('button', { name: 'Start again' }).click()
  await page.getByRole('button', { name: 'Clear everything' }).click()
  await page.locator('input[type=file]').setInputFiles(path!)
  await expect(page.getByText('Assessment opened.')).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('1 of 35 answered')).toBeVisible()
})

test('rejects a bad file without losing answers', async ({ page }) => {
  await page.goto('/#check/5')
  await page.getByRole('group', { name: /anti-malware software active/i }).getByText('Yes', { exact: true }).click()
  await page.goto('/#more')
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"evil"}') })
  await expect(page.getByText(/couldn't be opened/)).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('1 of 35 answered')).toBeVisible()
})

for (const [hash, heading] of [['#privacy', 'Privacy notice'], ['#accessibility', 'Accessibility statement']]) {
  test(`${heading} page is accessible`, async ({ page }) => {
    await page.goto('/' + hash)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    const r = await axe(page).analyze()
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  })
}

test('evidence notes are saved and shown in the action plan', async ({ page }) => {
  await page.goto('/#check/4')
  const q = page.getByRole('group', { name: /multi-factor authentication/i })
  await q.getByText('Partly', { exact: true }).click()
  await q.locator('summary').click()
  await expect(q.getByText(/Good evidence:/)).toBeVisible()
  await expect(q.getByText('DSPT item 4.5.3 (mandatory)')).toBeVisible()
  await q.getByLabel('Where is your evidence? (optional)').fill('M365 admin screenshots, IG folder')
  await expect(q.getByText('Noted')).toBeVisible()
  expect((await axe(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  await page.goto('/#plan')
  await expect(page.locator('.gap').getByText('Evidence: M365 admin screenshots, IG folder')).toBeVisible()
})

test('snapshots compare a reassessment with the last one', async ({ page }) => {
  const mfa = page.getByRole('group', { name: /multi-factor authentication/i })
  const patch = page.getByRole('group', { name: /14 days of release/i })
  await page.goto('/#check/4'); await mfa.getByText('No', { exact: true }).click()
  await page.goto('/#check/3'); await patch.getByText('Yes', { exact: true }).click()
  await page.goto('/#plan')
  await page.getByLabel('Snapshot name (optional)').fill('Q1 baseline')
  await page.getByRole('button', { name: 'Save snapshot' }).click()
  await expect(page.getByText(/Q1 baseline/).first()).toBeVisible()
  await page.goto('/#check/4'); await mfa.getByText('Yes', { exact: true }).click()
  await page.goto('/#check/3'); await patch.getByText('Partly', { exact: true }).click()
  await page.goto('/#plan')
  const track = page.locator('#track')
  await expect(track.getByText(/1\s*gap closed/)).toBeVisible()
  await expect(track.locator('summary', { hasText: 'Closed since then (1)' })).toBeVisible()
  await expect(track.locator('summary', { hasText: 'New gaps since then (1)' })).toBeVisible()
  expect((await axe(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  // Start a reassessment but keep history
  await page.goto('/#more')
  await page.getByRole('button', { name: 'Start again' }).click()
  await page.getByRole('button', { name: 'Clear answers, keep snapshots' }).click()
  await page.goto('/#plan')
  await expect(track.getByText(/Q1 baseline/).first()).toBeVisible()
  // PDF still downloads with a comparison
  await page.goto('/#check/4'); await mfa.getByText('Yes', { exact: true }).click()
  await page.goto('/#plan')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF action plan' }).click()])
  expect(dl.suggestedFilename()).toMatch(/\.pdf$/)
  await page.getByRole('button', { name: /Delete snapshot/ }).click()
  await expect(track.getByText(/Q1 baseline/)).toHaveCount(0)
})

test('threat lens reacts to answers', async ({ page }) => {
  const lens = page.locator('#threats')
  await page.goto('/#plan')
  await expect(lens.getByText('Ransomware', { exact: true })).toBeVisible()
  await page.goto('/#check/3')
  await page.getByRole('group', { name: /14 days of release/i }).getByText('No', { exact: true }).click()
  await page.goto('/#plan')
  await expect(lens.locator('.th', { hasText: 'Ransomware' }).getByText('Exposed')).toBeVisible()
  expect((await axe(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
})

test.describe('tools', () => {
  test.use({ serviceWorkers: 'block' })

  test('email spoofing check reports missing DMARC', async ({ page }) => {
    await page.route(/cloudflare-dns\.com|dns\.google/, async (r) => {
      const u = new URL(r.request().url()); const name = u.searchParams.get('name'); const type = u.searchParams.get('type')
      const Answer = type === 'MX' && name === 'riverside.example' ? [{ name, type: 15, data: '10 mx.riverside.example.' }]
        : type === 'TXT' && name === 'riverside.example' ? [{ name, type: 16, data: '"v=spf1 include:mail.example ~all"' }] : []
      await r.fulfill({ contentType: 'application/dns-json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ Status: 0, Answer }) })
    })
    await page.goto('/#tools')
    await page.getByRole('link', { name: /Email spoofing check/ }).last().click()
    await page.getByLabel('Practice domain or website address').fill('https://www.riverside.example/contact')
    await page.getByRole('button', { name: 'Check domain' }).click()
    await expect(page.getByRole('heading', { name: 'Results for riverside.example' })).toBeVisible()
    await expect(page.getByText(/No DMARC record/)).toBeVisible()
    await expect(page.getByText(/Not protected/)).toBeVisible()
    expect((await axe(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  })

  test('email check spots a DMARC value pasted on the root record', async ({ page }) => {
    await page.route(/cloudflare-dns\.com|dns\.google/, async (r) => {
      const u = new URL(r.request().url()); const name = u.searchParams.get('name'); const type = u.searchParams.get('type')
      const Answer = type === 'TXT' && name === 'swap.example' ? [{ name, type: 16, data: '"v=DMARC1; p=none; rua=mailto:d@swap.example"' }] : []
      await r.fulfill({ contentType: 'application/dns-json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ Status: 0, Answer }) })
    })
    await page.goto('/#email')
    await page.getByLabel('Practice domain or website address').fill('swap.example')
    await page.getByRole('button', { name: 'Check domain' }).click()
    await expect(page.getByText(/Fix the record mistake/)).toBeVisible()
    await expect(page.getByText(/DMARC record on the wrong name/).first()).toBeVisible()
  })

  test('DMARC report reader summarises uploaded reports', async ({ page }) => {
    await page.route(/cloudflare-dns\.com|dns\.google/, (r) => r.abort())
    await page.goto('/#email')
    await page.locator('#rr-files').setInputFiles(['src/lib/__fixtures__/google.xml', 'src/lib/__fixtures__/microsoft.xml'])
    await expect(page.getByText('38.92.48.74')).toBeVisible()
    await expect(page.getByText('203.0.113.9')).toBeVisible()
    await expect(page.getByText(/Keep collecting until you have at least 14 days/)).toBeVisible()
    expect((await axe(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  })

  test('asset register flags unsupported software and exports', async ({ page }) => {
    await page.goto('/')
    await page.goto('/#tools')
    await page.getByRole('link', { name: /Asset register/ }).last().click()
    await expect(page.getByRole('heading', { name: 'Is anything out of support?' })).toBeVisible()
    await page.getByRole('button', { name: '+ Add a device or software' }).click()
    await page.getByLabel('Device or item 1', { exact: true }).fill('Reception PC')
    await page.getByLabel('Software', { exact: true }).selectOption('win10-22h2')
    await page.getByLabel('How many', { exact: true }).fill('4')
    await expect(page.getByText('4 items are out of support.')).toBeVisible()
    await page.getByLabel('Enrolled in paid Extended Security Updates').check()
    await expect(page.getByText('Extended updates (ESU)')).toBeVisible()
    expect((await axe(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
    const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download asset register (PDF)' }).click()])
    expect(pdf.suggestedFilename()).toMatch(/^asset-register-.*\.pdf$/)
    const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download as spreadsheet (CSV)' }).click()])
    expect(csv.suggestedFilename()).toMatch(/\.csv$/)
    await page.reload()
    await expect(page.getByLabel('Device or item 1', { exact: true })).toHaveValue('Reception PC')
  })

  test('email check handles bad input and network failure', async ({ page }) => {
    await page.route(/cloudflare-dns\.com|dns\.google/, (r) => r.abort())
    await page.goto('/#email')
    await page.getByLabel('Practice domain or website address').fill('not a domain')
    await page.getByRole('button', { name: 'Check domain' }).click()
    await expect(page.getByRole('alert')).toContainText('Enter a domain')
    await page.getByLabel('Practice domain or website address').fill('practice.example')
    await page.getByRole('button', { name: 'Check domain' }).click()
    await expect(page.getByRole('alert')).toContainText("Couldn't reach the DNS service")
  })
})

test('outage drill records notes and gaps and produces both PDFs', async ({ page }) => {
  await page.goto('/#tools')
  await page.getByRole('link', { name: /Outage drill/ }).last().click()
  await page.getByLabel('Facilitator').fill('Practice manager')
  await page.getByLabel('What would you actually do?').fill('Call GP IT from the printed card')
  await page.getByRole('button', { name: 'Next update' }).click()
  await expect(page.getByRole('heading', { name: 'Patients are arriving' })).toBeVisible()
  await page.getByLabel(/We found a gap here/).check()
  await page.getByText('Show good practice').click()
  await expect(page.getByText(/Print or export the next day/)).toBeVisible()
  expect((await axe(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  await page.getByLabel('Actions agreed (owner and date)').fill('Print lists nightly – reception lead')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download exercise record (PDF)' }).click()])
  expect(dl.suggestedFilename()).toMatch(/^bcp-exercise-.*\.pdf$/)
  await page.getByLabel('ICB GP IT service desk').fill('0191 000 0000')
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download contacts card (PDF)' }).click()])
  expect(dl2.suggestedFilename()).toMatch(/^emergency-contacts-.*\.pdf$/)
  await page.reload()
  await expect(page.getByLabel('ICB GP IT service desk')).toHaveValue('0191 000 0000')
  await expect(page.getByLabel('Facilitator')).toHaveValue('Practice manager')
})
