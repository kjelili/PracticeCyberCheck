# PracticeSecure Check

A cyber readiness self-assessment for UK GP practices, covering the five **Cyber Essentials** controls (Requirements for IT Infrastructure v3.3, Danzell question set) and the **DSPT** data security standards.

## What it does
- 33 questions, each weighted Priority 1, 2 or 3. Priority 1 covers automatic fails and mandatory items, such as MFA on cloud services, the 14-day patching rule, unsupported software, the 95% training target and offline backups.
- Gives an overall score, a Cyber Essentials score, a DSPT score and a score for each area. Any Priority 1 gap blocks a "Ready" result.
- Produces a prioritised action plan with owner and due-date fields, and generates a branded **PDF action plan** (jsPDF).
- Lets you save an assessment to a file and reopen it. Imported files are validated and sanitised.
- Works offline once loaded, as an installable PWA.
- Has no backend, no cookies, no analytics and no patient data. A strict CSP is set in `vercel.json`.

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
- `src/lib/scoring.ts`: pure scoring logic, fully unit-tested.
- `src/lib/storage.ts`: local storage and file import/export, with input sanitising.
- `src/lib/pdf.ts`: the PDF action plan.
- `src/pages.tsx`: the privacy notice and accessibility statement.
- `e2e/`: browser tests, including axe accessibility scans on desktop and mobile.

## Disclaimer
This is an independent self-assessment aid. It is not Cyber Essentials certification and it does not submit anything to the DSPT. It is not affiliated with the NHS, NHS England, NCSC or IASME.
