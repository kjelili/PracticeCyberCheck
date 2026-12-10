import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { QUESTION_SET, TOTAL_QUESTIONS } from '../data/questions'
import { ANSWER_LABEL, band, frameworkName, pct, type Result } from './scoring'
import type { State } from './storage'

const BRAND: [number, number, number] = [30, 58, 95]
const RED: [number, number, number] = [180, 35, 24]
const AMBER: [number, number, number] = [161, 92, 7]
const GREEN: [number, number, number] = [10, 122, 85]
const MUTED: [number, number, number] = [86, 100, 118]

const bandColour = (key: string) => (key === 'ready' ? GREEN : key === 'nearly' ? AMBER : key === 'none' ? MUTED : RED)

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function buildActionPlan(state: State, r: Result): jsPDF {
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
  const who = [state.meta.name || 'GP practice', state.meta.by && `completed by ${state.meta.by}`, formatDate(state.meta.date)].filter(Boolean).join('  ·  ')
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
          `${g.question.t}\nYour answer: ${ANSWER_LABEL[g.answer]}\n\nAction: ${g.question.a}\nRef: ${g.question.r}`,
          o?.who ?? '',
          o?.due ?? '',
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

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setTextColor(...MUTED).setFont('helvetica', 'normal').setFontSize(7.5)
    doc.text('PracticeSecure Check · independent self-assessment · not affiliated with the NHS, NHS England, NCSC or IASME', M, doc.internal.pageSize.getHeight() - 8)
    doc.text(`${i} / ${pages}`, W - M, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
  }
  return doc
}

export function pdfFileName(state: State): string {
  const slug = (state.meta.name || 'practice').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'practice'
  return `action-plan-${slug}-${state.meta.date}.pdf`
}
