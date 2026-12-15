/** A 20–30 minute tabletop exercise for a GP practice team. Evidence for DSPT 7.1.2 (mandatory) and 7.1.7. */
export interface Inject { id: string; time: string; title: string; situation: string; questions: string[]; goodPractice: string[] }

export const DRILL = {
  version: '2026.1',
  title: 'Clinical system down: suspected ransomware at a supplier',
  intro: 'Read each update aloud to the team, discuss the questions for 4–5 minutes, and note what you would actually do. Mark a gap whenever the answer is "we don\'t know" or "it isn\'t written down". There are no wrong answers: gaps found now are gaps you can fix before a real incident.',
}

export const INJECTS: Inject[] = [
  {
    id: 'i1', time: 'Monday 08:05', title: 'Nobody can log in',
    situation: 'Reception cannot open the clinical system. Two GPs report the same. Phones work. An email from your clinical system supplier says they are "investigating a service issue".',
    questions: ['Who leads the response today, and who is their deputy?', 'Who do you call first, and is that number written down somewhere other than a computer?', 'How do you tell all staff what is happening?'],
    goodPractice: ['Name an incident lead and a deputy straight away.', 'Call your ICB GP IT service desk and the supplier, using numbers from your printed contacts card.', 'Start a written log with times, decisions and who made them.', 'Do not keep restarting machines. If one device is behaving oddly, disconnect it from the network but do not wipe it.'],
  },
  {
    id: 'i2', time: 'Monday 08:30', title: 'Patients are arriving',
    situation: 'Thirty patients are booked this morning and more are calling. Online booking and the appointment list are unavailable.',
    questions: ['Do you have a printed or offline copy of today\'s appointments?', 'How do clinicians record consultations without the system?', 'How do you decide who must be seen today?'],
    goodPractice: ['Print or export the next day\'s appointment lists every evening, or know how to get them from your GP IT provider.', 'Keep a stock of paper consultation forms and a clear process for adding them to the record later.', 'Prioritise urgent and vulnerable patients, and rebook routine reviews.', 'Use national services that may still be working on a separate device, if your ICB confirms they are unaffected.'],
  },
  {
    id: 'i3', time: 'Monday 10:00', title: 'It is ransomware, and it will take days',
    situation: 'The supplier confirms a ransomware attack. Restoration may take several days. Pathology results and electronic prescriptions are delayed.',
    questions: ['How do you handle urgent test results and prescriptions?', 'What do you tell patients, and through which channels?', 'Who speaks to the ICB, and who handles media or social media questions?'],
    goodPractice: ['Agree a results route with your ICB and local labs, for example urgent results by phone.', 'Know how to issue paper prescriptions safely and track them.', 'Put a short message on the phone line and website. Tell patients you will never ask for bank details, as scam texts often follow publicised attacks.', 'Route media enquiries through the ICB communications team.'],
  },
  {
    id: 'i4', time: 'Monday 12:00', title: '"I clicked a link yesterday"',
    situation: 'A staff member says she clicked a link in an email that looked like it came from the supplier, and entered her password.',
    questions: ['What do you do in the next 15 minutes?', 'Who decides whether this is a reportable data breach?', 'How would you know if patient data has been taken?'],
    goodPractice: ['Isolate her device, reset her passwords, and check MFA is on for her accounts.', 'Tell your GP IT provider and DPO, and record it in the incident log.', 'If personal data may be at risk, assess it with your DPO. Reportable breaches go through the DSPT incident tool within 72 hours.', 'Thank her for reporting quickly: people must feel safe to own up.'],
  },
  {
    id: 'i5', time: 'Wednesday', title: 'Systems are back',
    situation: 'The clinical system is restored. There are two days of paper notes, results and prescriptions to reconcile.',
    questions: ['Who checks that every paper record, result and prescription gets into the system?', 'Who decides you are back to normal?', 'When will you review what happened and update the plan?'],
    goodPractice: ['Assign named staff to back-enter and double-check records, prioritising results and medicines.', 'The incident lead formally closes the incident and records the decision.', 'Hold a debrief within two weeks, update the business continuity plan, and share the lessons with the team.'],
  },
]

export const CONTACT_FIELDS: { id: string; label: string; hint?: string }[] = [
  { id: 'lead', label: 'Incident lead (name and mobile)' },
  { id: 'deputy', label: 'Deputy incident lead (name and mobile)' },
  { id: 'gpit', label: 'ICB GP IT service desk', hint: 'Phone number and reference for out-of-hours' },
  { id: 'supplier', label: 'Clinical system supplier support' },
  { id: 'telephony', label: 'Telephone system provider' },
  { id: 'dpo', label: 'Data Protection Officer' },
  { id: 'icb', label: 'ICB primary care team' },
  { id: 'lab', label: 'Local pathology lab (urgent results)' },
  { id: 'building', label: 'Building, power and landlord' },
  { id: 'other', label: 'Other' },
]
