/**
 * The attacks actually hitting UK health and care organisations, and which questions defend against each.
 * Sources are listed in `src` and shown in the app. Review alongside the question set.
 */
export interface Threat {
  id: string
  name: string
  why: string
  qs: string[]
  src: { label: string; url: string }
}

export const THREATS: Threat[] = [
  {
    id: 'ransomware', name: 'Ransomware',
    why: 'Ransomware is described as the greatest current cyber threat to the NHS. The 2024 Synnovis attack delayed more than 11,000 appointments and disrupted GP practices for months.',
    qs: ['su1', 'su2', 'su3', 'mp1', 'mp2', 'ua2', 'fw3', 'sc3', 'd3b', 'd3c'],
    src: { label: "King's College London, Building NHS resilience to ransomware (2026)", url: 'https://www.kcl.ac.uk/warstudies/assets/building-nhs-resilience-to-ransomware.pdf' },
  },
  {
    id: 'phishing', name: 'Phishing, including AI-written emails',
    why: 'In April 2026 the government warned that AI is making attacks faster and more convincing. Well-written fake emails are how most attackers get in.',
    qs: ['ua3', 'ua5', 'd2a', 'd2c', 'mp2'],
    src: { label: 'DSIT, AI cyber threats: open letter to business leaders (April 2026)', url: 'https://www.gov.uk/government/publications/ai-cyber-threats-open-letter-to-business-leaders' },
  },
  {
    id: 'accounts', name: 'Account takeover',
    why: 'Stolen or guessed passwords give attackers the same access as your staff. MFA and prompt leaver processes stop most of it.',
    qs: ['ua1', 'ua2', 'ua3', 'ua4', 'ua5', 'fw2', 'sc2', 'sc4'],
    src: { label: 'NCSC, Cyber Essentials: Requirements for IT Infrastructure v3.3', url: 'https://www.ncsc.gov.uk/cyberessentials/resources' },
  },
  {
    id: 'website', name: 'Website hijack and email spoofing',
    why: 'In April 2026, out-of-date GP websites were hijacked to link to illicit content. Domains without email protection can also be spoofed to send scam messages to your patients.',
    qs: ['d4d', 'sc1'],
    src: { label: 'Digital Health News, NHS England investigating compromised GP websites (April 2026)', url: 'https://www.digitalhealth.net/2026/04/nhse-investigating-cyber-issue-as-more-sites-link-to-illicit-content/' },
  },
  {
    id: 'supplier', name: 'Supplier breach',
    why: 'Attacks on suppliers reach practices too: a GP software supplier used by about 2,000 practices disclosed a cyber attack in December 2025.',
    qs: ['d4c', 'ua3', 'd3a', 'd3b'],
    src: { label: 'Digital Health News, NHS GP software supplier hit by cyber attack (December 2025)', url: 'https://www.digitalhealth.net/2025/12/nhs-gp-software-supplier-hit-by-cyber-attack/' },
  },
  {
    id: 'disruption', name: 'Service disruption (denial of service, outages)',
    why: 'The NCSC warned in 2026 that state-aligned hacktivists keep targeting UK organisations to knock services offline. Practices need to keep working when systems are down.',
    qs: ['d3a', 'd3b', 'd3c', 'd4e'],
    src: { label: 'NCSC, warning over hacktivist groups disrupting UK organisations (January 2026)', url: 'https://www.ncsc.gov.uk/news/ncsc-issues-warning-over-hacktivist-groups-disrupting-uk-organisations-online-services' },
  },
]

export type Exposure = 'unknown' | 'exposed' | 'partly' | 'protected'

/** Exposure from answers: any No/Not sure on a Priority 1 question = exposed; any gap = partly; all yes/N/A = protected. */
export function exposure(t: Threat, answers: Record<string, string>, critical: Set<string>): { level: Exposure; gaps: string[]; answered: number } {
  const ans = t.qs.filter((q) => answers[q])
  const gaps = t.qs.filter((q) => ['no', 'unsure', 'partly'].includes(answers[q]))
  if (!ans.length) return { level: 'unknown', gaps, answered: 0 }
  const hard = t.qs.some((q) => critical.has(q) && (answers[q] === 'no' || answers[q] === 'unsure'))
  const level: Exposure = hard ? 'exposed' : gaps.length ? 'partly' : 'protected'
  return { level, gaps, answered: ans.length }
}
