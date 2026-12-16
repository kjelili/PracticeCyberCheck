import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { CONTACT_FIELDS, DRILL, INJECTS } from '../data/drill'
import { formatDate, pdfSafe } from './pdf'
import { localDate, type State } from './storage'
import { LIFECYCLE_CHECKED } from '../data/lifecycle'
import { STATUS_LABEL, counts, endOf, nameOf, sortAssets, statusOf } from './assets'

const BRAND: [number, number, number] = [30, 58, 95]
const MUTED: [number, number, number] = [86, 100, 118]
const RED: [number, number, number] = [180, 35, 24]

function header(doc: jsPDF, title: string, sub: string) {
  const W = doc.internal.pageSize.getWidth()
  doc.setFillColor(...BRAND).rect(0, 0, W, 28, 'F')
  doc.setTextColor(255, 255, 255).setFont('helvetica', 'bold').setFontSize(16).text(title, 16, 13)
  doc.setFont('helvetica', 'normal').setFontSize(10).text(pdfSafe(sub), 16, 21)
}
function footer(doc: jsPDF, label: string) {
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    doc.setTextColor(...MUTED).setFont('helvetica', 'normal').setFontSize(7.5)
    doc.text(label, 16, H - 8)
    doc.text(`${i} / ${n}`, W - 16, H - 8, { align: 'right' })
  }
}

export function buildDrillRecord(s: State): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const d = s.drill
  header(doc, 'Business continuity exercise record', `${s.meta.name || 'GP practice'}  ·  ${formatDate(d.date)}`)
  const gaps = INJECTS.filter((i) => d.gaps[i.id]).length
  autoTable(doc, {
    startY: 36,
    body: [
      ['Scenario', DRILL.title],
      ['Facilitator', pdfSafe(d.facilitator) || '—'],
      ['Attended by', pdfSafe(d.attendees) || '—'],
      ['Gaps found', `${gaps} of ${INJECTS.length} updates raised a gap`],
      ['Evidence for', 'DSPT 2026-27 GP items 7.1.2 (business continuity plan covers cyber security and is tested, mandatory) and 7.1.7 (plan exercised for a cyber incident in the last 12 months)'],
    ],
    styles: { fontSize: 9.5, cellPadding: 2 },
    columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold', textColor: BRAND } },
    theme: 'plain',
    margin: { left: 16, right: 16 },
  })
  autoTable(doc, {
    head: [['Time', 'Update and questions', 'What the team said they would do', 'Gap?']],
    body: INJECTS.map((i) => [i.time, `${i.title}\n${i.situation}\n\n${i.questions.map((q) => `• ${q}`).join('\n')}`, pdfSafe(d.notes[i.id] ?? '') || '(no notes recorded)', d.gaps[i.id] ? 'Yes' : 'No']),
    styles: { fontSize: 8.5, cellPadding: 2, valign: 'top' },
    headStyles: { fillColor: BRAND },
    columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 74 }, 3: { cellWidth: 14, halign: 'center' } },
    didParseCell: (c) => { if (c.section === 'body' && c.column.index === 3 && c.cell.raw === 'Yes') { c.cell.styles.textColor = RED; c.cell.styles.fontStyle = 'bold' } },
    rowPageBreak: 'avoid',
    margin: { left: 16, right: 16 },
  })
  autoTable(doc, {
    head: [['Actions agreed (owner and date)']],
    body: [[pdfSafe(d.actions) || '(none recorded)']],
    styles: { fontSize: 9.5, cellPadding: 2.5, minCellHeight: 30, valign: 'top' },
    headStyles: { fillColor: BRAND },
    margin: { left: 16, right: 16 },
  })
  autoTable(doc, {
    body: [['Signed by the incident lead or practice manager:', ''], ['Date:', ''], ['Next exercise due (within 12 months):', '']],
    styles: { fontSize: 9.5, cellPadding: { top: 6, bottom: 2, left: 0, right: 0 }, lineColor: [150, 150, 150], lineWidth: { bottom: 0.2 } },
    columnStyles: { 0: { cellWidth: 75, fontStyle: 'bold' } },
    theme: 'plain',
    rowPageBreak: 'avoid',
    margin: { left: 16, right: 16 },
  })
  footer(doc, `practicesecurecheck.org · exercise ${DRILL.version} · keep with your business continuity plan`)
  return doc
}

export function buildContactsCard(s: State): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  header(doc, 'Cyber incident emergency contacts', s.meta.name || 'GP practice')
  doc.setTextColor(...RED).setFont('helvetica', 'bold').setFontSize(10)
  doc.text('Print this. Keep copies away from computers: at reception, in the practice manager\'s bag and off-site.', 16, 36, { maxWidth: 178 })
  autoTable(doc, {
    startY: 42,
    body: CONTACT_FIELDS.map((f) => [f.label, pdfSafe(s.contacts[f.id] ?? '')]),
    styles: { fontSize: 11, cellPadding: { top: 5, bottom: 5, left: 2, right: 2 }, lineColor: [180, 180, 180], lineWidth: { bottom: 0.2 } },
    columnStyles: { 0: { cellWidth: 70, fontStyle: 'bold', textColor: BRAND } },
    theme: 'plain',
    margin: { left: 16, right: 16 },
  })
  const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
  doc.setTextColor(20, 32, 46).setFont('helvetica', 'bold').setFontSize(10.5).text('First steps', 16, y)
  doc.setFont('helvetica', 'normal').setFontSize(9.5)
  doc.text([
    '1. Name an incident lead and start a written log with times and decisions.',
    '2. Call the ICB GP IT service desk. Do not keep restarting machines; disconnect a suspect device from the network, but do not wipe it.',
    '3. Switch to your business continuity plan: paper lists, paper consultation forms, urgent patients first.',
    '4. If personal data may be at risk, involve your DPO. Reportable breaches go through the DSPT incident tool within 72 hours.',
    '5. Report cyber incidents to the NCSC at report.ncsc.gov.uk.',
  ].flatMap((l) => doc.splitTextToSize(l, 178) as string[]), 16, y + 6)
  footer(doc, 'practicesecurecheck.org · evidence for DSPT 2026-27 GP item 7.3.2 (emergency contacts kept securely, separate from your computer, and up to date)')
  return doc
}

export function drillFileName(s: State, kind: 'exercise' | 'contacts'): string {
  const slug = (s.meta.name || 'practice').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'practice'
  return kind === 'exercise' ? `bcp-exercise-${slug}-${s.drill.date}.pdf` : `emergency-contacts-${slug}.pdf`
}

export function buildAssetRegister(s: State, today = localDate()): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' })
  header(doc, 'Digital asset register and support status', `${s.meta.name || 'GP practice'}  ·  ${formatDate(today)}`)
  const c = counts(s.assets, today)
  doc.setTextColor(20, 32, 46).setFont('helvetica', 'normal').setFontSize(9.5)
  doc.text(pdfSafe(`${c.unsupported} unsupported · ${c.soon} ending within 6 months · ${c.esu} on extended updates (ESU) · ${c.ok} supported · ${c.unknown} unknown. Support dates checked ${formatDate(LIFECYCLE_CHECKED)} against Microsoft lifecycle pages.`), 16, 36, { maxWidth: 265 })
  autoTable(doc, {
    startY: 42,
    head: [['Device or item', 'Software', 'Qty', 'Owner', 'Support ends', 'Status']],
    body: sortAssets(s.assets, today).map((a) => {
      const end = endOf(a)
      return [pdfSafe(a.label) || '—', pdfSafe(nameOf(a)) || '—', String(a.qty), pdfSafe(a.owner) || '—', end === null ? 'No fixed end' : end ? formatDate(end) : 'Unknown', STATUS_LABEL[statusOf(a, today).status]]
    }),
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: BRAND },
    columnStyles: { 2: { cellWidth: 12, halign: 'right' }, 5: { cellWidth: 42 } },
    didParseCell: (d) => {
      if (d.section !== 'body' || d.column.index !== 5) return
      const v = String(d.cell.raw)
      if (v === 'Unsupported') { d.cell.styles.textColor = RED; d.cell.styles.fontStyle = 'bold' }
      else if (v === 'Support ends soon') d.cell.styles.textColor = [161, 92, 7]
    },
    margin: { left: 16, right: 16 },
  })
  footer(doc, 'practicesecurecheck.org · evidence for DSPT 2026-27 GP items 7.1.1 (digital asset register) and 8.1.4 (unsupported software) · Cyber Essentials v3.3 security update management')
  return doc
}

export function assetFileName(s: State, ext: 'pdf' | 'csv'): string {
  const slug = (s.meta.name || 'practice').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'practice'
  return `asset-register-${slug}-${localDate()}.${ext}`
}
