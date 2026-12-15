export type Weight = 'critical' | 'high' | 'medium'
export type Framework = 'ce' | 'dspt'
export type Answer = 'yes' | 'partly' | 'no' | 'unsure' | 'na'

export interface Question {
  id: string
  w: Weight
  t: string
  h?: string
  a: string
  r: string
}
export interface Section {
  id: string
  fw: Framework
  title: string
  intro: string
  qs: Question[]
}

export const QUESTION_SET = {
  version: '2026.3',
  basis: 'Cyber Essentials Requirements for IT Infrastructure v3.3 (Danzell, April 2026) and DSPT data security standards',
  reviewed: '2026-12-15',
}

export const SECTIONS: Section[] = [
  { id: 'fw', fw: 'ce', title: 'Firewalls and internet gateways', intro: 'Cyber Essentials control 1: stop unwanted traffic reaching your devices.', qs: [
    { id: 'fw1', w: 'high', t: 'Is every device that connects to the internet protected by a firewall? This includes laptops used at home.', h: 'A boundary firewall or router firewall, a software firewall on each device, or both.', a: 'Make sure every in-scope device sits behind a boundary firewall or has its software firewall switched on, including devices used for remote working.', r: 'CE v3.3 – Firewalls' },
    { id: 'fw2', w: 'critical', t: 'Have default passwords on routers and firewalls been changed to strong, unique ones?', h: 'Admin passwords printed on the device or set by the supplier count as defaults.', a: 'Change every router and firewall admin password to a strong unique one (12+ characters) and record who holds it. Ask your ICB GP IT provider to confirm this for managed devices.', r: 'CE v3.3 – Firewalls' },
    { id: 'fw3', w: 'high', t: "Is the firewall's admin interface blocked from the internet, or protected by MFA or an IP allow list?", a: 'Turn off remote administration from the internet, or protect it with multi-factor authentication or an IP allow list.', r: 'CE v3.3 – Firewalls' },
    { id: 'fw4', w: 'medium', t: 'Are inbound firewall rules written down and approved, with unused rules removed?', h: 'Each open port should have a business reason someone signed off.', a: 'Review the inbound rules, write down a business reason for each, and remove any that are not needed.', r: 'CE v3.3 – Firewalls' },
    { id: 'fw5', w: 'high', t: 'Is the software firewall switched on for every desktop and laptop?', h: 'For example, Windows Defender Firewall or the macOS firewall.', a: "Turn on the built-in software firewall on all desktops and laptops and lock the setting so users can't switch it off.", r: 'CE v3.3 – Firewalls' },
  ]},
  { id: 'sc', fw: 'ce', title: 'Secure configuration', intro: "Cyber Essentials control 2: remove what you don't need and lock down what you keep.", qs: [
    { id: 'sc1', w: 'medium', t: "Have you removed or disabled user accounts, software and services you don't need?", h: 'For example old staff accounts, trial software or unused remote-access tools.', a: 'Audit installed software and accounts on every device. Remove anything unused, especially remote-access tools nobody is responsible for.', r: 'CE v3.3 – Secure configuration' },
    { id: 'sc2', w: 'critical', t: 'Have default or easy-to-guess passwords been changed on all devices and software?', h: 'Printers, Wi-Fi, door-entry systems and admin accounts included.', a: 'Change all default passwords (Wi-Fi, printers, network storage, building systems) to strong unique passwords and store them in a password manager.', r: 'CE v3.3 – Secure configuration' },
    { id: 'sc3', w: 'medium', t: "Is auto-run switched off, so files from USB sticks and downloads can't run on their own?", a: 'Disable auto-run and auto-play for removable media and network locations through Group Policy or device settings.', r: 'CE v3.3 – Secure configuration' },
    { id: 'sc4', w: 'high', t: 'Do devices lock themselves and need a password, PIN or biometric to unlock, with protection against repeated guessing?', h: 'For example, lock after 10 failed attempts or add a growing delay.', a: 'Set screen lock on all devices, require a PIN, password or biometric, and turn on lockout or throttling after repeated failed attempts.', r: 'CE v3.3 – Secure configuration' },
  ]},
  { id: 'su', fw: 'ce', title: 'Security update management', intro: 'Cyber Essentials control 3: keep everything supported and patched.', qs: [
    { id: 'su1', w: 'critical', t: 'Is all software and every operating system licensed and still supported by its maker?', h: 'Unsupported items must be removed or isolated from the internet.', a: 'List any unsupported operating systems and software. Upgrade, replace or isolate them from the internet before you apply. Unsupported software means an automatic fail.', r: 'CE v3.3 – Security update management; DSPT standard 8' },
    { id: 'su2', w: 'critical', t: 'Are critical and high-risk security updates installed within 14 days of release?', h: 'This includes operating systems, browsers, apps, router firmware and phones.', a: 'Set up a patching process that installs critical and high-risk updates within 14 days, and keep a record. Missing the 14-day rule means an automatic fail.', r: 'CE v3.3 – Security update management' },
    { id: 'su3', w: 'medium', t: 'Are automatic updates switched on wherever possible?', a: 'Turn on automatic updates for operating systems, browsers and apps where possible. Use your managed update service for the rest.', r: 'CE v3.3 – Security update management' },
  ]},
  { id: 'ua', fw: 'ce', title: 'User access control', intro: 'Cyber Essentials control 4: the right people, the right access, with strong sign-in.', qs: [
    { id: 'ua1', w: 'high', t: 'Does every person have their own named account, with no shared logins?', h: "Shared reception or 'admin' logins count as shared.", a: 'Replace shared logins with named accounts so every action can be traced to one person.', r: 'CE v3.3 – User access control; DSPT standard 4' },
    { id: 'ua2', w: 'critical', t: 'Are admin accounts used only for admin tasks, never for email or browsing?', h: 'Staff who need admin rights should have a separate everyday account.', a: "Give admin users a separate standard account for daily work. Remove admin rights from anyone who doesn't need them.", r: 'CE v3.3 – User access control' },
    { id: 'ua3', w: 'critical', t: 'Is multi-factor authentication (MFA) on for every cloud service that offers it?', h: 'For example email, Microsoft 365, online consultation and messaging tools, and supplier portals.', a: 'Turn on MFA for every user on every cloud service that supports it. Under the Danzell question set, missing MFA on any cloud service is an automatic fail.', r: 'CE v3.3 – User access control (cloud services and MFA)' },
    { id: 'ua4', w: 'high', t: "Are leavers' accounts and smartcards disabled promptly?", h: 'Ideally on their last working day, using a written leaver checklist.', a: 'Add account and smartcard removal to your leaver checklist and check it every month against the staff list.', r: 'CE v3.3 – User access control; DSPT standard 4' },
    { id: 'ua5', w: 'medium', t: 'Are passwords strong: at least 12 characters, or at least 8 with MFA, and never common passwords?', h: 'Encourage three random words and a password manager.', a: 'Set a password policy (12+ characters, or 8+ with MFA), block common passwords and promote a password manager.', r: 'CE v3.3 – User access control' },
  ]},
  { id: 'mp', fw: 'ce', title: 'Malware protection', intro: 'Cyber Essentials control 5: stop malicious software running.', qs: [
    { id: 'mp1', w: 'critical', t: 'Is anti-malware software active and kept up to date on every device, or is application allow-listing in place?', a: 'Make sure anti-malware (for example Microsoft Defender) is on, updating and centrally monitored on every device, or use application allow-listing.', r: 'CE v3.3 – Malware protection' },
    { id: 'mp2', w: 'medium', t: "Does it scan files when they're opened and block known malicious websites?", a: 'Turn on on-access scanning and web protection so known malicious sites are blocked.', r: 'CE v3.3 – Malware protection' },
  ]},
  { id: 'd1', fw: 'dspt', title: 'Data and governance (DSPT standards 1, 2 and 5)', intro: 'Who is accountable, what data you hold and how you review risk.', qs: [
    { id: 'd1a', w: 'high', t: 'Do you have a named Data Protection Officer, Caldicott Guardian and senior lead for information risk?', a: 'Name your DPO (often provided by your ICB), Caldicott Guardian and senior information risk lead, and record them in the DSPT.', r: 'DSPT standard 1' },
    { id: 'd1b', w: 'high', t: 'Is your information asset register or record of processing up to date?', h: 'What data you hold, where it is, who can access it and the legal basis.', a: 'Update your information asset register and record of processing, and review them at least once a year.', r: 'DSPT standard 1' },
    { id: 'd1c', w: 'high', t: 'Is a current privacy notice published on your website and in the practice?', a: 'Publish an up-to-date privacy notice. Your ICB or DPO service usually provides a GP template.', r: 'DSPT standard 1' },
    { id: 'd1d', w: 'medium', t: 'Have all staff signed confidentiality and acceptable-use agreements?', h: 'Locums, students and volunteers included.', a: 'Make sure everyone, including locums and temporary staff, has signed confidentiality and acceptable-use agreements, and keep the records.', r: 'DSPT standard 2' },
    { id: 'd1e', w: 'medium', t: 'Are data security risks reviewed at least once a year, with actions tracked?', a: 'Hold an annual data security risk review, record the risks and track actions to completion.', r: 'DSPT standard 5' },
  ]},
  { id: 'd2', fw: 'dspt', title: 'People and access (DSPT standards 3 and 4)', intro: 'Training and controlling who can see what.', qs: [
    { id: 'd2a', w: 'critical', t: 'Have at least 95% of staff completed data security awareness training in the last 12 months?', a: 'Get at least 95% of staff through data security awareness training in the 12 months before you submit, and keep completion records.', r: 'DSPT standard 3' },
    { id: 'd2b', w: 'high', t: 'Is access to the clinical system and smartcard roles set by job role and reviewed regularly?', a: "Check that clinical system and smartcard roles match each person's job, remove excess access and review at least once a year.", r: 'DSPT standard 4' },
    { id: 'd2c', w: 'medium', t: 'Have staff been taught to spot phishing, and do they know how to report a suspicious email?', a: "Run short phishing awareness sessions and make sure everyone knows how to report suspicious emails, for example through NHSmail's spam reporting.", r: 'DSPT standard 3; standard 9' },
  ]},
  { id: 'd3', fw: 'dspt', title: 'Incidents and continuity (DSPT standards 6 and 7)', intro: 'Being ready when something goes wrong.', qs: [
    { id: 'd3a', w: 'high', t: 'Do staff know how to report a data security incident, and do you know which incidents must be reported within 72 hours?', a: 'Write a one-page incident procedure. Include reporting serious incidents through the DSPT incident tool within 72 hours where required.', r: 'DSPT standard 6' },
    { id: 'd3b', w: 'high', t: 'Do you have a business continuity plan for losing the clinical system, phones or internet, tested in the last 12 months?', h: 'For example, a tabletop exercise.', a: 'Write or refresh your business continuity plan for losing IT, phones or internet, and test it with a 30-minute tabletop exercise.', r: 'DSPT standard 7' },
    { id: 'd3c', w: 'critical', t: 'Are locally held files backed up, with a copy kept offline or immutable, and has a restore been tested?', h: 'For example, shared drives and documents not held in the hosted clinical system.', a: 'Back up all locally held data, keep at least one copy offline or immutable, and test a restore. Record the date and result.', r: 'DSPT standard 7' },
  ]},
  { id: 'd4', fw: 'dspt', title: 'Technology and suppliers (DSPT standards 8, 9 and 10)', intro: 'Knowing your kit, protecting it and holding suppliers to account.', qs: [
    { id: 'd4a', w: 'high', t: 'Do you keep an up-to-date list of all hardware and software?', a: 'Build a hardware and software inventory (device, owner, operating system, version, support end date) and review it every quarter.', r: 'DSPT standard 8' },
    { id: 'd4b', w: 'high', t: 'Are laptops and removable media encrypted, or is removable media blocked?', a: 'Encrypt all laptops (for example with BitLocker), and block or encrypt USB storage.', r: 'DSPT standard 9' },
    { id: 'd4c', w: 'medium', t: "Do IT and data supplier contracts include data security terms, and have you checked suppliers' certifications?", h: 'For example, Cyber Essentials or their own DSPT status.', a: 'List your IT and data suppliers, check their contracts include data security and protection clauses, and record their Cyber Essentials or DSPT status.', r: 'DSPT standard 10' },
    { id: 'd4d', w: 'high', t: 'Is the practice website (and any old or legacy website) kept updated, with admin logins protected by MFA?', h: 'In April 2026 several GP websites running out-of-date WordPress were hijacked to link to illicit content. Old sites that are no longer used count too.', a: 'List every website and domain the practice owns, including old ones. Switch off or delete legacy sites, keep the content system and plugins updated (or use a managed provider), and protect admin logins with MFA.', r: 'NCSC small business guidance; CE v3.3 – Security update management' },
    { id: 'd4e', w: 'medium', t: "Is the practice signed up to the NCSC's free Early Warning service?", h: 'The government and the NCSC asked all UK organisations to register in 2026. It alerts you to exposed systems and malicious activity on your network.', a: "Register at the NCSC's Early Warning service, add your practice domains and public IP addresses, and name who receives the alerts. Your ICB GP IT provider can help with the IP addresses.", r: 'NCSC Early Warning; DSIT open letter, April 2026' },
  ]},
]

export const ALL_QUESTIONS = SECTIONS.flatMap((s) => s.qs.map((q) => ({ ...q, section: s })))
export const TOTAL_QUESTIONS = ALL_QUESTIONS.length
