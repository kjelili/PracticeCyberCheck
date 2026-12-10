# PracticeSecure Check

A cyber readiness self-assessment for UK GP practices, covering the five Cyber Essentials controls (v3.3, Danzell question set) and the DSPT data security standards.

- 33 questions, each weighted Priority 1, 2 or 3. Priority 1 covers automatic fails and mandatory items, such as MFA on cloud services, the 14-day patching rule, unsupported software and the 95% training target.
- Gives an overall score, a Cyber Essentials score, a DSPT score and a score for each area.
- Produces a prioritised action plan with owner and due-date fields, which prints to a PDF.
- Answers are stored only in the browser (localStorage). You can save them to and open them from a JSON file.
- There is no backend, no tracking and no patient data. A strict CSP is set in `vercel.json`.

## Deploy
Static site: push this folder to GitHub, import it in Vercel (no framework, no build command), then add your domain.

## Before launch
- Check the questions against the current NCSC *Requirements for IT Infrastructure* and IASME question set whenever they are updated (each April).
- Check the product name is free to use (IPO trademark search).
- Don't use NHS logos or branding.
