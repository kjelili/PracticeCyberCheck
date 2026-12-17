/** Splits text so that the first mention of each glossary term can be tapped for a plain-English meaning. */
export interface Gloss { term: string; def: string; match: string[] }
export type Piece = { text: string } | { text: string; term: string; def: string }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function makeSplitter(glossary: Gloss[]) {
  const alts = glossary.flatMap((g) => g.match.map((m) => ({ m, g }))).sort((a, b) => b.m.length - a.m.length)
  const re = new RegExp(`(?<![\\w-])(${alts.map((a) => esc(a.m)).join('|')})(?![\\w-])`, 'gi')
  const find = (hit: string) => alts.find((a) => a.m.toLowerCase() === hit.toLowerCase())?.g
  return (text: string, seen: Set<string> = new Set()): Piece[] => {
    const out: Piece[] = []
    let last = 0
    for (const m of text.matchAll(re)) {
      const g = find(m[0])
      if (!g || seen.has(g.term)) continue
      seen.add(g.term)
      if (m.index! > last) out.push({ text: text.slice(last, m.index) })
      out.push({ text: m[0], term: g.term, def: g.def })
      last = m.index! + m[0].length
    }
    if (last < text.length) out.push({ text: text.slice(last) })
    return out
  }
}
