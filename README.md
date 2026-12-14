# sirajos.com

Marketing site for SirajOS, the academy management platform for Islamic education institutions. *Less admin. More teaching.*

Plain HTML and CSS, with no build step and no dependencies.

## Files

| Path | What it is |
|---|---|
| `index.html` | Landing page |
| `privacy.html`, `terms.html` | Privacy policy and website terms of use |
| `404.html` | Page shown for unknown URLs |
| `assets/site.js` | Nav, platform tabs, scroll reveal and the early-access form |
| `assets/fonts/` | Self-hosted Inter font (no requests to Google) |
| `assets/og-image.png` | Link-preview image for WhatsApp, LinkedIn and X |
| `vercel.json` | Security headers (including the Content Security Policy) and caching |
| `supabase/` | Database migrations and the `notify-early-access` Edge Function (not part of the site) |

## Run it locally

```bash
python3 scripts/serve.py
```

Then open http://localhost:4321. This small server sends the same headers as Vercel (from `vercel.json`), so anything the Content Security Policy would block in production is blocked locally too.

## Early-access form

Requests are saved to the `early_access_requests` table in the **sirajos-web** Supabase project (US East). The publishable key in `assets/site.js` can only insert rows; it can't read, change or delete them. View requests in the Supabase dashboard under Table Editor.

**Email alerts:** after each new request, a database trigger calls the `notify-early-access` Edge Function, which emails hello@sirajos.com through [Resend](https://resend.com) with Reply-To set to the person who asked. It needs the `RESEND_API_KEY` secret (Supabase dashboard > Edge Functions > Secrets) and sirajos.com verified in Resend. Until then, requests wait with an empty `notified_at` and are emailed on the next call after the key is set. The SQL is in `supabase/migrations/`. To deploy a change to the function:

```bash
npx supabase functions deploy notify-early-access --no-verify-jwt --project-ref yvcaivbmmmgicakchlow
```

## Deploying

Hosted on Vercel as a static site (project `sirajos-web`): no framework, no build command, output directory is the repo root. `.vercelignore` keeps repo-only files (`README.md`, `scripts/`, `supabase/`, `.claude/`) off the live site.

The repo is private and owned by the `sirajos` GitHub org, which Vercel's free plan can't deploy from automatically, so pushing to `main` does **not** deploy. Deploy from this folder with the Vercel CLI:

```bash
npx vercel@latest login          # once per machine
npx vercel@latest deploy --prod  # publishes to sirajos.com
```

Run the second command after committing a change. `npx vercel@latest deploy` (no `--prod`) makes a private preview link to check first.

**Content Security Policy:** if you edit either of the two one-line inline scripts (the `js` class in the `index.html` head, or the footer year script), update its `sha256` hash in `vercel.json`, or the browser will block it. If you add a new third-party service, add its domain to the policy too.
