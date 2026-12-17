# PracticeSecure Check

A cyber readiness self-assessment for UK GP practices, covering the five **Cyber Essentials** controls (Requirements for IT Infrastructure v3.3, Danzell question set) and the **DSPT** data security standards.

**Live at [practicesecurecheck.org](https://practicesecurecheck.org/).** Source: [github.com/kjelili/PracticeCyberCheck](https://github.com/kjelili/PracticeCyberCheck).

## What it does
- 33 questions, each weighted Priority 1, 2 or 3. Priority 1 covers automatic fails and mandatory items, such as MFA on cloud services, the 14-day patching rule, unsupported software, the 95% training target and offline backups.
- Gives an overall score, a Cyber Essentials score, a DSPT score and a score for each area. Any Priority 1 gap blocks a "Ready" result.
- Produces a prioritised action plan with owner and due-date fields, and generates a branded **PDF action plan** (jsPDF).
- **Evidence notes:** each question shows what good evidence looks like, plus a field for where the practice keeps it. Notes appear in the action plan and a PDF **evidence register**.
- **Exact DSPT links:** each question is linked to the matching DSPT 2026-27 (v9) evidence items for GP practices (category 4), with their mandatory status, from NHS England's official spreadsheet. The app and the PDF also list the mandatory DSPT items this check doesn't cover.
- **Reassessment tracking:** saves dated snapshots (the last 12 are kept), compares current answers with any snapshot (score changes, gaps closed, new, improved or worse), and adds a progress summary to the PDF.
- Lets you save an assessment to a file and reopen it. Imported files are validated and sanitised.
- Works offline once loaded, as an installable PWA.
- Has no backend, no cookies, no analytics and no patient data. A strict CSP is set in `vercel.json`.

## Welcoming features (v1.5)
- **First-visit welcome**: three skippable screens explain what the app does and that answers stay in the browser, then offer a quick start or the full check.
- **Quick start** (`#quick`): the 9 Priority 1 questions (automatic fails and mandatory items) on one screen.
- **Welcome back**: the home screen picks up the section you were last on.
- **Tap to explain**: terms such as MFA, DSPT, firewall and DMARC show a plain-English meaning when tapped (`src/data/glossary.ts`).
- **Send to your IT supplier**: writes an email for one gap or all of them (Priority 1 or all), opened in the practice's own email app, or copied or downloaded when it is too long for a mail link.

## Tools (v1.3)
- **Threat lens:** links every answer to the six attack types hitting UK health and care now (ransomware, AI-written phishing, account takeover, website hijack and spoofing, supplier breach, service disruption), each with a cited source, and grades exposure as Exposed, Partly protected or Protected.
- **Email spoofing check** (`#email`): reads a domain's public SPF, DMARC, MTA-STS and DNSSEC status through DNS-over-HTTPS (Cloudflare, with Google as a fallback) and explains each fix in plain English. Only the domain name is sent.
- **Outage drill** (`#drill`): a five-update tabletop exercise ("clinical system down: suspected ransomware at a supplier"), with notes, gap flags, good practice to reveal after discussion, and a signed exercise record PDF (DSPT 7.1.2 and 7.1.7). It also produces a printable emergency contacts card (DSPT 7.3.2).
- **Record mistake detection** (v1.3): spots a DMARC value pasted on the root record (which wipes SPF), SPF on `_dmarc`, curly quotes, typos and a bad `rua` address, and gives staged DMARC guidance (Step 1 monitor, Step 2 quarantine, Step 3 reject).
- **DMARC report reader** (v1.3): drop in the `.zip`, `.gz` or `.xml` aggregate reports from Google, Microsoft and others. Parsed in the browser (size and zip-bomb limits), it shows who sends as your domain, which sources fail, and whether it is safe to tighten the policy.
- **Asset register and out-of-support checker** (`#assets`, v1.3): list devices and software, checked against Microsoft lifecycle dates (checked 16 Dec 2026, in `src/data/lifecycle.ts`; review quarterly), with ESU handling and supplier dates for anything else. Exports a PDF and a CSV (formula-injection safe) as evidence for DSPT 7.1.1 and 8.1.4.
- **Two new questions** (35 in total): the practice website and legacy sites, and registration with the NCSC's Early Warning service.

## Stack
React 19, TypeScript, Vite, Vitest (unit tests), Playwright and axe-core (end-to-end and WCAG 2.2 AA tests), GitHub Actions CI, and Vercel for hosting.

## Develop
```powershell
npm install; if ($?) { npm run dev }
```

## Test
```powershell
npm run check            # lint, unit tests and production build
npx playwright install chromium; if ($?) { npm run test:e2e }
```

## Structure
- `src/data/questions.ts`: the versioned question set. **Review it every April** when Cyber Essentials updates.
- `src/data/evidence.ts`: evidence guidance and DSPT item links for each question.
- `src/data/dsptItems.ts`: the official GP DSPT evidence items. **Regenerate this each toolkit year** from the NHS England spreadsheet.
- `src/lib/compare.ts`: snapshot comparison.
- `src/lib/scoring.ts`: pure scoring logic, fully unit-tested.
- `src/lib/storage.ts`: local storage and file import/export, with input sanitising.
- `src/lib/pdf.ts`: the PDF action plan.
- `src/pages.tsx`: the privacy notice and accessibility statement.
- `e2e/`: browser tests, including axe accessibility scans on desktop and mobile.

## Disclaimer
This is an independent self-assessment aid. It is not Cyber Essentials certification and it does not submit anything to the DSPT. It is not affiliated with the NHS, NHS England, NCSC or IASME.

## Domain
The app is served from `practicesecurecheck.org` on Vercel. In Vercel, open the project's Settings → Domains and add `practicesecurecheck.org` and `www.practicesecurecheck.org` (redirect `www` to the bare domain). Then, at the domain registrar, add the DNS records that Vercel shows: usually an `A` record for `practicesecurecheck.org` and a `CNAME` record for `www`. HTTPS certificates are issued automatically.

## Security and licence
- Report vulnerabilities privately, as set out in [SECURITY.md](SECURITY.md). The live site also publishes `/.well-known/security.txt` (RFC 9116). Renew its `Expires` date every year.
- `.github/workflows/security-scan.yml` runs a passive OWASP ZAP baseline scan of the live site every Monday, or on demand. Set the repository variable `SITE_URL` to `https://practicesecurecheck.org` to switch it on. Reports are kept for 90 days as security evidence for DTAC.
- Released under the [MIT licence](LICENSE), so an NHS organisation can host and adapt its own copy.

The Public Sans typeface is bundled through Fontsource under the SIL Open Font Licence 1.1.
