import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { ALL_QUESTIONS, QUESTION_SET, TOTAL_QUESTIONS } from '../data/questions'
import { ANSWER_LABEL, band, frameworkName, pct, type Result } from './scoring'
import { DSPT_VERSION, EVIDENCE, dsptLabel, uncoveredMandatory } from '../data/evidence'
import { compare, signed } from './compare'
import type { Snapshot, State } from './storage'

const BRAND: [number, number, number] = [30, 58, 95]
const RED: [number, number, number] = [180, 35, 24]
const AMBER: [number, number, number] = [161, 92, 7]
const GREEN: [number, number, number] = [10, 122, 85]
const MUTED: [number, number, number] = [86, 100, 118]

// The built-in PDF fonts only cover Windows-1252. Fold accents and replace anything else so user text never garbles.
const WIN1252_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ')
export function pdfSafe(input: string): string {
  // eslint-disable-next-line no-control-regex -- tab, LF and CR are allowed on purpose
  const ok = (c: string) => /[\x09\x0a\x0d\x20-\x7e\xa0-\xff]/.test(c) || WIN1252_EXTRA.has(c)
  return Array.from(input.replace(/\u2212/g, '-').normalize('NFC'), (c) => {
    if (ok(c)) return c
    const base = c.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    return base && Array.from(base).every(ok) ? base : '?'
  }).join('')
}
const sign = (n: number | null) => pdfSafe(signed(n))

const bandColour = (key: string) => (key === 'ready' ? GREEN : key === 'nearly' ? AMBER : key === 'none' ? MUTED : RED)

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function buildActionPlan(state: State, r: Result, baseline?: Snapshot): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const M = 16
  let y = M

  doc.setFillColor(...BRAND)
  doc.rect(0, 0, W, 30, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold').setFontSize(17)
  doc.text('Cyber and data security action plan', M, 13)
  doc.setFont('helvetica', 'normal').setFontSize(10)
  const who = pdfSafe([state.meta.name || 'GP practice', state.meta.by && `completed by ${state.meta.by}`, formatDate(state.meta.date)].filter(Boolean).join('  ·  '))
  doc.text(who, M, 21)
  y = 40

  doc.setTextColor(...MUTED).setFontSize(9)
  const intro = `Self-assessment against ${QUESTION_SET.basis}. ${r.answered} of ${TOTAL_QUESTIONS} questions answered. Question set ${QUESTION_SET.version}. This is not a certification.`
  doc.text(doc.splitTextToSize(intro, W - 2 * M), M, y)
  y += 12

  const tiles: [string, number | null, number][] = [
    ['Overall readiness', pct(r.all), r.criticalGaps.all],
    ['Cyber Essentials', pct(r.ce), r.criticalGaps.ce],
    ['DSPT standards', pct(r.dspt), r.criticalGaps.dspt],
  ]
  const tw = (W - 2 * M - 8) / 3
  tiles.forEach(([label, p, crit], i) => {
    const x = M + i * (tw + 4)
    const b = band(p, crit)
    doc.setDrawColor(216, 222, 230).roundedRect(x, y, tw, 28, 2, 2)
    doc.setTextColor(...bandColour(b.key)).setFont('helvetica', 'bold').setFontSize(20)
    doc.text(p === null ? '–' : `${p}%`, x + tw / 2, y + 11, { align: 'center' })
    doc.setTextColor(...MUTED).setFont('helvetica', 'normal').setFontSize(9)
    doc.text(label, x + tw / 2, y + 17, { align: 'center' })
    doc.setTextColor(...bandColour(b.key)).setFont('helvetica', 'bold').setFontSize(8)
    doc.text(b.label, x + tw / 2, y + 23, { align: 'center' })
  })
  y += 34

  if (r.criticalGaps.all > 0) {
    doc.setFillColor(255, 244, 224).rect(M, y, W - 2 * M, 11, 'F')
    doc.setTextColor(...AMBER).setFont('helvetica', 'bold').setFontSize(9.5)
    doc.text(`${r.criticalGaps.all} Priority 1 gap${r.criticalGaps.all > 1 ? 's' : ''}: automatic fails or mandatory requirements. Fix these first.`, M + 3, y + 7)
    y += 15
  }

  if (baseline) {
    const c = compare(baseline.answers, state.answers)
    doc.setFillColor(230, 246, 239).rect(M, y, W - 2 * M, 16, 'F')
    doc.setTextColor(...GREEN).setFont('helvetica', 'bold').setFontSize(9.5)
    doc.text(pdfSafe(`Progress since ${formatDate(baseline.date)}${baseline.label ? ` (${baseline.label})` : ''}`), M + 3, y + 6)
    doc.setTextColor(20, 32, 46).setFont('helvetica', 'normal').setFontSize(9)
    doc.text(`Overall ${sign(c.delta.all)} points · Cyber Essentials ${sign(c.delta.ce)} · DSPT ${sign(c.delta.dspt)} · ${c.closed.length} gaps closed · ${c.opened.length} new · Priority 1 gaps ${sign(c.delta.critical)}`, M + 3, y + 12)
    y += 20
  }

  autoTable(doc, {
    startY: y,
    head: [['Area', 'Framework', 'Score', 'Gaps']],
    body: r.sections.map((s) => [s.section.title, frameworkName(s.section.fw), pct(s) === null ? '–' : `${pct(s)}%`, String(s.gaps)]),
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: BRAND },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
    margin: { left: M, right: M },
  })

  doc.addPage()
  doc.setTextColor(20, 32, 46).setFont('helvetica', 'bold').setFontSize(14)
  doc.text('Action plan', M, M + 2)
  if (!r.gaps.length) {
    doc.setFont('helvetica', 'normal').setFontSize(10).text('No gaps among the answered questions.', M, M + 10)
  } else {
    autoTable(doc, {
      startY: M + 6,
      head: [['#', 'Priority', 'Gap and action', 'Owner', 'Due']],
      body: r.gaps.map((g, i) => {
        const o = state.owners[g.question.id]
        return [
          String(i + 1),
          `P${g.priority}\n${frameworkName(g.section.fw)}`,
          `${g.question.t}\nYour answer: ${ANSWER_LABEL[g.answer]}\n\nAction: ${g.question.a}\nRef: ${g.question.r} · ${dsptLabel(g.question.id)}${state.evidence[g.question.id] ? `\nEvidence: ${pdfSafe(state.evidence[g.question.id])}` : ''}`,
          pdfSafe(o?.who ?? ''),
          pdfSafe(o?.due ?? ''),
        ]
      }),
      styles: { fontSize: 8.5, cellPadding: 2.2, valign: 'top' },
      rowPageBreak: 'avoid',
      headStyles: { fillColor: BRAND },
      columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 24 }, 3: { cellWidth: 28 }, 4: { cellWidth: 22 } },
      didParseCell: (d) => {
        if (d.section === 'body' && d.column.index === 1) {
          const p = r.gaps[d.row.index].priority
          d.cell.styles.textColor = p === 1 ? RED : p === 2 ? AMBER : BRAND
          d.cell.styles.fontStyle = 'bold'
        }
      },
      margin: { left: M, right: M },
    })
  }

  // Evidence register: every answered question, for assessors and the DSPT submission.
  const answered = ALL_QUESTIONS.filter((q) => state.answers[q.id])
  if (answered.length) {
    doc.addPage()
    doc.setTextColor(20, 32, 46).setFont('helvetica', 'bold').setFontSize(14).text('Evidence register', M, M + 2)
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED)
    doc.text(`Where the evidence for each answer is kept. DSPT items are from the ${DSPT_VERSION} toolkit for GP practices.`, M, M + 8, { maxWidth: W - 2 * M })
    autoTable(doc, {
      startY: M + 14,
      head: [['Question', 'Answer', 'DSPT', 'Evidence location']],
      body: answered.map((q) => [q.t, ANSWER_LABEL[state.answers[q.id]], EVIDENCE[q.id]?.items.join(', ') || 'CE only', state.evidence[q.id] ? pdfSafe(state.evidence[q.id]) : '—']),
      styles: { fontSize: 8, cellPadding: 1.8, valign: 'top' },
      headStyles: { fillColor: BRAND },
      columnStyles: { 1: { cellWidth: 18 }, 2: { cellWidth: 26 }, 3: { cellWidth: 52 } },
      didParseCell: (d) => {
        if (d.section === 'body' && d.column.index === 3 && d.cell.raw === '—') d.cell.styles.textColor = MUTED
      },
      rowPageBreak: 'avoid',
      margin: { left: M, right: M },
    })
  }

  const gapsDspt = uncoveredMandatory()
  autoTable(doc, {
    head: [[`Mandatory DSPT items not covered by this check (${gapsDspt.length}) – prepare these separately`]],
    body: gapsDspt.map((i) => [`${i.ref}  ${i.text}`]),
    styles: { fontSize: 8, cellPadding: 1.6, valign: 'top' },
    headStyles: { fillColor: [91, 58, 153] },
    rowPageBreak: 'avoid',
    margin: { left: M, right: M },
  })

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setTextColor(...MUTED).setFont('helvetica', 'normal').setFontSize(7.5)
    doc.text('PracticeSecure Check (practicesecurecheck.org) · independent self-assessment · not affiliated with the NHS, NHS England, NCSC or IASME', M, doc.internal.pageSize.getHeight() - 8)
    doc.text(`${i} / ${pages}`, W - M, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
  }
  return doc
}

export function pdfFileName(state: State): string {
  const slug = (state.meta.name || 'practice').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'practice'
  return `action-plan-${slug}-${state.meta.date}.pdf`
}
