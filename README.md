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

## Run it locally

```bash
python3 scripts/serve.py
```

Then open http://localhost:4321. This small server sends the same headers as Vercel (from `vercel.json`), so anything the Content Security Policy would block in production is blocked locally too.

## Early-access form

Requests are saved to the `early_access_requests` table in the **sirajos-web** Supabase project (US East). The publishable key in `assets/site.js` can only insert rows; it can't read, change or delete them. View requests in the Supabase dashboard under Table Editor.

## Deploying

Hosted on Vercel as a static site: no framework, no build command, output directory is the repo root. Every push to `main` deploys.

**Content Security Policy:** if you edit either of the two one-line inline scripts (the `js` class in the `index.html` head, or the footer year script), update its `sha256` hash in `vercel.json`, or the browser will block it. If you add a new third-party service, add its domain to the policy too.
