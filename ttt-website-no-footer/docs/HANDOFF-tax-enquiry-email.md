# Handoff: the Tax enquiry client email (TTTFG-5925)

For Luc, or a Claude session working in this repo, to refine the email a client gets after submitting the Tax enquiry. Written 3 Dec 2026.

## Where things stand

- Branch `feature/TTTFG-5925-tax-enquiry`, pushed. Latest commits: `85dcead` (thank-you screen, client email, no field hints) and `8d68d1b` (TTT logo in the email header).
- The Vercel Preview of this branch uses Dev Dataverse and sends real emails (Luc set the Preview variables on 3 Dec).
- Nothing is live yet. The website goes live only after the Dataverse changes reach Prod (TTT-solutions PR #388, then the Prod deploy, then My Day, then this website's merge).

## What the client gets after Submit

One email, sent straight away (inside `after()` in `submitTaxEnquiry`, so the thank-you screen does not wait for it):

- Subject: `TTT Tax Services: Thank you for your application`
- From: `EMAIL_SENDER_ADDRESS`; replies go to admin@ttt-tax.co.za
- Attachment: the Letter of Engagement with TTT's terms, filled in with their details and marked accepted online (`TTT-LoE-Accepted-<date>-<id>.pdf`, built in `app/lib/loe-pdf.ts`)
- Body: TTT logo, "Thank you for your application", Dear <first name>, the reference and accepted date, "What happens next?" with two steps, the phone and email line, Kind regards.

The tax team also gets the new-lead email (`sendTeamNotificationEmail`) and an "LoE signed by" email with the same PDF, both to `EMAIL_TAX_ADDRESSES`. The welcome email comes later from Dataverse, when a consultant converts the lead in My Day; it is not in this repo.

## Where to change it

| What | File |
|---|---|
| The email's HTML | `app/lib/email-templates.ts`, `buildTaxEnquiryClientHtml` (at the end of the file) |
| The next steps | `TAX_ENQUIRY_NEXT_STEPS` in the same file. The thank-you screen reads the same list, so a change shows in both |
| Brand name, phone, reply address | `SERVICE_BRANDING.tax` in the same file. Never type them into the HTML |
| Logo | `EMAIL_LOGO_URL`, else `https://ttt-financial-forms.vercel.app/ttt-logo-white.png` |
| Subject and sending | `sendSignedLoeEmails` in `app/lib/email.ts`, the `variant: "taxEnquiry"` branch |
| Thank-you screen | `ThankYou` in `app/components/TaxEnquiryForm.tsx` |

`sendSignedLoeEmails` is also used by the separate LoE signing page. Only the `taxEnquiry` variant is the Tax enquiry's email; leave the other branch as it is.

## Rules

- No long dashes (the em dash or en dash) anywhere in the text. Use a hyphen with spaces, a comma or a colon.
- Email HTML: inline styles and tables only (Outlook ignores `<style>` blocks and most CSS layout). Keep the 600px table.
- Escape anything that comes from the client (`esc()` in `buildTaxEnquiryClientHtml`).

## Preview it without sending

```bash
cd ttt-website-no-footer
npx tsx -e "import('./app/lib/email-templates.ts').then(m => require('fs').writeFileSync('email-preview.html', m.buildTaxEnquiryClientHtml({ firstName: 'Thandi', referenceId: 'TTT-TEST-0001', acceptedAtDisplay: '3 December 2026 at 15:20' })))"
```

Open `email-preview.html` in a browser. Delete it afterwards (do not commit it).

## Send a real test

Either submit the form on the Vercel Preview (creates a lead in Dev; use a test email address and tell Daniel so it goes on the clean-up list), or run `sendSignedLoeEmails` locally with `variant: "taxEnquiry"` and a sample PDF (`npx tsx scripts/sample-tax-loe.ts out.pdf`). Locally that needs `EMAIL_SENDER_ADDRESS` set and the Dev Dataverse lines in `.env.local`; set `EMAIL_TAX_ADDRESSES` empty or to yourself so the team list gets nothing.

## Checks before committing

- `npx tsc --noEmit -p .`
- Preview the HTML (above) and, for screen changes, look at the thank-you screen.
- One commit per round on this branch; Daniel merges when the Prod Dataverse change is live.
