import { DSPT_BY_REF, DSPT_GP_ITEMS } from './dsptItems'

/**
 * Evidence guidance and DSPT links for each question.
 *
 * `items` are DSPT 2026-27 (v9) evidence item refs for GP practices (category 4), checked against the
 * official NHS England spreadsheet (see dsptItems.ts). An empty list means the question is a Cyber Essentials
 * control with no direct GP DSPT evidence item. Tests check every ref exists in the official list.
 */
export interface EvidenceGuide { ev: string; items: string[]; other?: string }

export const DSPT_VERSION = '2026-27 (v9)'
export const DSPT_ITEMS_VERIFIED = true

export const EVIDENCE: Record<string, EvidenceGuide> = {
  fw1: { ev: 'Network diagram or device list showing which firewall protects each device, including remote workers. A statement from your GP IT provider for managed kit.', items: [] },
  fw2: { ev: 'Record (not the password itself) showing when router and firewall admin passwords were changed and who holds them. GP IT provider statement for managed devices.', items: ['9.1.1'] },
  fw3: { ev: 'Screenshot of firewall settings showing remote administration disabled, or MFA or an IP allow list on the admin interface.', items: [] },
  fw4: { ev: 'Firewall rule list with a business reason and approver for each inbound rule, and the date of the last review.', items: [] },
  fw5: { ev: 'Screenshot or device management report showing the software firewall is on for every desktop and laptop.', items: [] },
  sc1: { ev: 'Software and account review log listing what was removed or disabled, and when.', items: [] },
  sc2: { ev: 'Checklist of devices and systems (Wi-Fi, printers, NAS, door entry) confirming default passwords were changed, with dates.', items: ['9.1.1'] },
  sc3: { ev: 'Group Policy or device management setting showing auto-run and auto-play disabled.', items: [] },
  sc4: { ev: 'Policy or device management report showing screen lock timeout, PIN or password requirement and lockout settings.', items: [] },
  su1: { ev: 'Hardware and software inventory with support end dates, and a plan for anything unsupported.', items: ['8.1.4', '8.2.1'] },
  su2: { ev: 'Patch management report or update history showing critical and high-risk updates applied within 14 days.', items: ['8.3.1'] },
  su3: { ev: 'Screenshot or policy showing automatic updates are enabled, or the managed update service in use.', items: ['8.3.1'] },
  ua1: { ev: 'User account list matched to the staff list, showing no shared or generic logins in use.', items: ['4.1.1'] },
  ua2: { ev: 'List of admin accounts and their holders, showing each admin also has a separate everyday account and has signed an administrator agreement.', items: ['4.3.1', '4.4.1'] },
  ua3: { ev: 'List of every cloud and remotely accessible service, with a screenshot showing MFA enforced for all users on each.', items: ['4.5.3'] },
  ua4: { ev: 'Leaver checklist and a monthly comparison of the leavers list against active accounts and smartcards.', items: ['4.2.4'] },
  ua5: { ev: 'Password policy document and screenshot of the password settings that enforce it.', items: [] },
  mp1: { ev: 'Anti-malware console or report showing protection active and up to date on every device.', items: ['6.2.1'] },
  mp2: { ev: 'Screenshot showing on-access scanning and web protection switched on.', items: ['6.2.1'] },
  d1a: { ev: 'Names and roles of the DPO, Caldicott Guardian and senior information risk lead, and minutes showing data security is discussed at practice meetings.', items: ['1.1.5'] },
  d1b: { ev: 'Current information asset register and record of processing activities, with the date of the last review.', items: ['1.1.2'] },
  d1c: { ev: 'Link to the privacy notice on your website and a photo or copy of the version displayed in the practice.', items: ['1.1.3'] },
  d1d: { ev: 'Employment contracts and volunteer or locum agreements containing data security clauses, and your induction checklist.', items: ['2.2.1', '2.1.1'] },
  d1e: { ev: 'Data security risk register naming your top three risks, the date of the last review and the action log.', items: ['1.3.6', '5.2.1'] },
  d2a: { ev: 'Training completion report showing the percentage of staff who completed data security and cyber security training in the last 12 months.', items: ['3.2.1'] },
  d2b: { ev: 'Up-to-date record of staff and their roles, with smartcard and clinical system access matched to each role and the review date.', items: ['4.1.1', '4.2.4'] },
  d2c: { ev: 'Record of phishing awareness sessions or briefings (part of annual cyber security training), and your instructions on how to report suspicious emails.', items: ['3.2.1'] },
  d3a: { ev: 'Breach reporting procedure and incident log, including any incidents reported through the DSPT incident tool.', items: ['6.1.1', '6.1.3', '5.1.1'] },
  d3b: { ev: 'Business continuity plan covering data and cyber security, with the date and notes of the last test or exercise.', items: ['7.1.2', '7.1.7'] },
  d3c: { ev: 'Backup schedule, evidence of an offline or immutable copy, and a record of the last successful restore test.', items: ['7.3.4'] },
  d4a: { ev: 'Digital asset register of hardware and software with owner, version and support end date, and the last review date.', items: ['7.1.1'] },
  d4b: { ev: 'Encryption report (for example BitLocker status) for all laptops and tablets, and the removable media policy or block setting.', items: ['9.5.2'] },
  d4c: { ev: "Supplier list with products, services and contacts, contract data security clauses, and each IT supplier's Cyber Essentials or DSPT status.", items: ['10.1.2', '10.2.1', '10.2.2'] },
  d4d: { ev: 'List of practice websites and domains (including legacy ones), the date the content system and plugins were last updated, and a screenshot of MFA on the admin login.', items: [], other: 'Good practice (NCSC); no direct DSPT GP item' },
  d4e: { ev: 'Early Warning registration confirmation, the domains and IP addresses registered, and who receives the alerts.', items: [], other: 'Government and NCSC advice, 2026; no direct DSPT GP item' },
}

const fmt = (refs: string[]) => refs.map((r) => `${r}${DSPT_BY_REF[r]?.mandatory ? ' (mandatory)' : ''}`).join(', ')

export function dsptLabel(id: string): string {
  const g = EVIDENCE[id]
  if (!g) return ''
  if (!g.items.length) return g.other ?? 'Cyber Essentials only (no direct DSPT item)'
  return `DSPT ${g.items.length > 1 ? 'items' : 'item'} ${fmt(g.items)}`
}

/** DSPT items that the app's tools (not the questions) produce evidence for. */
export const TOOL_COVERAGE: Record<string, string> = {
  '7.1.2': 'Outage drill: business continuity exercise record',
  '7.1.7': 'Outage drill: business continuity exercise record',
  '7.3.2': 'Outage drill: printable emergency contacts card',
}

/** Mandatory GP DSPT items that neither the questions nor the tools cover, so the practice knows what else to prepare. */
export function uncoveredMandatory() {
  const covered = new Set([...Object.values(EVIDENCE).flatMap((g) => g.items), ...Object.keys(TOOL_COVERAGE)])
  return DSPT_GP_ITEMS.filter((i) => i.mandatory && !covered.has(i.ref))
}
