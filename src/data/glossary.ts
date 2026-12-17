import { makeSplitter, type Gloss } from '../lib/explain'

export const GLOSSARY: Gloss[] = [
  { term: 'MFA', match: ['MFA', 'multi-factor authentication'], def: 'A second check when someone signs in, such as a code from a phone app, as well as the password.' },
  { term: 'firewall', match: ['firewall', 'firewalls'], def: 'A barrier that controls what can reach your computers from the internet. Your router usually has one, and each computer has its own.' },
  { term: 'DSPT', match: ['DSPT', 'Data Security and Protection Toolkit'], def: "The Data Security and Protection Toolkit: NHS England's yearly online self-assessment that every GP practice must complete." },
  { term: 'Cyber Essentials', match: ['Cyber Essentials'], def: 'A UK government-backed certificate showing your IT meets five basic security controls. An independent assessor checks your answers.' },
  { term: 'phishing', match: ['phishing'], def: 'Fake emails, texts or calls that try to trick staff into clicking a link, opening an attachment or giving away a password.' },
  { term: 'admin account', match: ['admin account', 'admin accounts', 'administrator account', 'administrator accounts', 'administrator'], def: 'An account that can install software and change settings. Use it only for those jobs, never for email or browsing.' },
  { term: 'encryption', match: ['encryption', 'encrypted', 'encrypt'], def: 'Scrambling the data on a device so that no one can read it without the password, even if the device is stolen.' },
  { term: 'router', match: ['router', 'routers'], def: 'The box that connects the practice network to the internet, usually supplied by your IT supplier or broadband provider.' },
  { term: 'malware', match: ['anti-malware', 'malware'], def: 'Harmful software such as viruses and ransomware. Anti-malware software (for example Microsoft Defender) finds and blocks it.' },
  { term: 'security update', match: ['security updates', 'security update', 'patch', 'patches', 'patching'], def: 'A fix from the software maker that closes a security hole. Attackers often use holes within days of a fix being released.' },
  { term: 'cloud service', match: ['cloud services', 'cloud service'], def: 'Software you use over the internet rather than install, such as NHSmail, Microsoft 365, online booking or your clinical system.' },
  { term: 'Caldicott Guardian', match: ['Caldicott Guardian'], def: 'The senior person, usually a GP partner, responsible for protecting patient confidentiality and making sure information is used properly.' },
  { term: 'business continuity plan', match: ['business continuity plan', 'business continuity'], def: 'Your written plan for keeping the practice running safely when systems, power or premises are unavailable.' },
  { term: 'unsupported', match: ['unsupported', 'out of support', 'end of support'], def: 'Software the maker no longer fixes. New security holes stay open forever, so it fails Cyber Essentials.' },
  { term: 'password manager', match: ['password manager', 'password managers'], def: 'An app that creates and remembers strong, different passwords for each account, so staff only need to remember one.' },
  { term: 'allow list', match: ['allow list', 'allow listing', 'application allow listing'], def: 'A setting that only lets approved programs run, which stops most malware even if someone opens it.' },
  { term: 'DPO', match: ['DPO', 'Data Protection Officer'], def: 'Your Data Protection Officer: the person, often provided through your ICB, who advises the practice on data protection law.' },
  { term: 'ICB', match: ['ICB', 'ICBs', 'integrated care board'], def: 'Integrated care board: the local NHS body that plans services and often provides GP IT support.' },
  { term: 'NCSC', match: ['NCSC', 'National Cyber Security Centre'], def: "The National Cyber Security Centre: part of GCHQ and the UK's official source of cyber security advice." },
  { term: 'DMARC', match: ['DMARC'], def: 'An email record that tells other mail systems to reject messages that pretend to come from your domain.' },
  { term: 'SPF', match: ['SPF'], def: 'An email record that lists which servers are allowed to send email for your domain.' },
]
export const split = makeSplitter(GLOSSARY)
