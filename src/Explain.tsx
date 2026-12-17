import { useId, useState } from 'react'
import { split } from './data/glossary'

/**
 * Text with glossary terms made tappable (first mention of each term only).
 * Meanings open after the whole sentence, so the text being read isn't split in two.
 */
export function Explain({ text }: { text: string }) {
  const parts = split(text)
  const [open, setOpen] = useState<number[]>([])
  const base = useId()
  const toggle = (i: number) => setOpen((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]))
  return (
    <>
      {parts.map((p, i) => ('term' in p
        ? <button key={i} type="button" className="term" aria-expanded={open.includes(i)} aria-controls={`${base}-${i}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(i) }}>{p.text}</button>
        : <span key={i}>{p.text}</span>))}
      {parts.map((p, i) => ('term' in p ? <span key={`d${i}`} id={`${base}-${i}`} className="term-def" role="note" hidden={!open.includes(i)}><strong>{p.term}:</strong> {p.def}</span> : null))}
    </>
  )
}
