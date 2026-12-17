/**
 * Ready-written emails from the practice to its IT supplier, one gap or several at once.
 * Plain text only; the practice sends it from its own email app.
 */
import type { Gap } from './scoring'
import { ANSWER_LABEL } from './scoring'

export interface Message { subject: string; body: string }
export const validEmail = (v: string) => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v.trim())

const item = (g: Gap, i?: number) => [
  `${i !== undefined ? `${i + 1}. ` : ''}${g.question.t}`,
  `   Our answer: ${ANSWER_LABEL[g.answer]}. Priority ${g.priority}${g.priority === 1 ? ' (automatic fail or mandatory)' : ''}.`,
  `   What's needed: ${g.question.a}`,
  `   Reference: ${g.question.r}`,
].join('\n')

export function supplierEmail(gaps: Gap[], practice: string, sender: string): Message {
  const who = practice.trim() || 'our practice'
  const one = gaps.length === 1
  const subject = one ? `Cyber security: help needed with "${shorten(gaps[0].question.t, 60)}"` : `Cyber security: ${gaps.length} items to fix at ${who}`
  const body = [
    'Hello,',
    one
      ? `We're working through our Cyber Essentials and Data Security and Protection Toolkit (DSPT) readiness at ${who}. Could you help us with the item below?`
      : `We're working through our Cyber Essentials and Data Security and Protection Toolkit (DSPT) readiness at ${who}. Could you help us with the ${gaps.length} items below? They're in priority order.`,
    gaps.map((g, i) => item(g, one ? undefined : i)).join('\n\n'),
    one
      ? 'Please let us know whether this is already in place (and what evidence you can give us), or what you would need to do, how long it would take and any cost.'
      : 'For each item, please let us know whether it is already in place (and what evidence you can give us), or what you would need to do, how long it would take and any cost.',
    `Thank you,\n${sender.trim() || '[your name]'}\n${who === 'our practice' ? '' : who}`.trim(),
  ].join('\n\n')
  return { subject, body }
}

function shorten(t: string, n: number) { return t.length <= n ? t.replace(/\?$/, '') : `${t.slice(0, n - 1).trimEnd()}…` }

/** mailto: link, or '' when it would be too long for email apps to open reliably. */
export function mailto(to: string, m: Message): string {
  const addr = validEmail(to) ? to.trim() : ''
  const href = `mailto:${addr}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body.replace(/\n/g, '\r\n'))}`
  return href.length <= 1900 ? href : ''
}
