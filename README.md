# Ashtavakra Media — website, client portal & admin

Live: https://ashtavakramedia.agency · Client portal: `/dashboard` · Admin: `/admin`

A fast static site + Vercel serverless API + free Upstash Redis database. No build step on Vercel.

## What's inside

| Area | Pages / files | What it does |
| --- | --- | --- |
| Website | `index.html`, `assets/home.js` | Brand story, services, work, process, Google Ads, WhatsApp API, reviews, contact form, Razorpay |
| Brand system | `assets/brand.js`, `assets/icons.svg`, `assets/tailwind.src.css` | The signature **eight bends → one straight line** animation (Ashtavakra = eight bends), shared header/footer, icons, cookie consent, deferred analytics |
| Booking | `book.html`, `assets/book.js` | Clients pick a date & slot (IST, with their local time) → admin confirms with a Google Meet link |
| Accounts | `signup.html`, `login.html`, `assets/auth.js` | Sign-up with name, email, phone, age (18+), gender, city, country, occupation, business, industry, turnover |
| Client dashboard | `dashboard.html`, `assets/dashboard.js` | Overview, projects & live ad results, request work, billing (UPI QR / bank / “I have paid”), meetings, live support chat, profile, password, data download, account deletion |
| Invoices | `invoice.html`, `assets/invoice.js` | Printable invoice / receipt → “Download PDF” |
| Admin | `admin/index.html`, `admin/admin.js` | Overview, leads, clients, meetings, requests, billing, projects & ads, live support, **Hisab book** (accounts), reviews, site content, world clock, settings |
| Video studio | `admin/editor.*` | Browser video editor (see below) |
| Legal | `privacy.html`, `terms.html`, `refund.html`, `404.html` | DPDP-Act-aware privacy policy, terms, refund policy |
| API | `api/public.js`, `api/auth.js`, `api/client.js`, `api/admin.js`, `api/_lib.js` | 4 serverless functions (Vercel Hobby allows 12) |
| Presentations | `admin/slides.*` | PowerPoint-style deck maker (see below) |
| Cloudflare | `functions/api/[[path]].js`, `_headers` | Runs the same API on Cloudflare Pages |

## Hosting: Cloudflare Pages (recommended — free, commercial use allowed)

The site runs on **either** Cloudflare Pages or Vercel from the same code.

1. Create a free account at dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git** → pick `ashtavakra-cluad`, branch `vercel-redesign`. The existing production project already tracks this branch.
2. Build settings: Framework preset **None**, Build command **empty**, Build output directory **`/`**.
   Then **Settings → Runtime → Compatibility flags**: add `nodejs_compat` (Production and Preview), compatibility date `2025-06-01` or later.
3. **Settings → Variables and Secrets** (type: Secret):
   - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` — from console.upstash.com → your database → REST API (the same database Vercel created works).
   - `ADMIN_PASSWORD` (12+ characters), optional `ADMIN_SECRET`.
4. **Deploy**, then **Custom domains → Set up a custom domain** → `ashtavakramedia.agency` (and `www`). Easiest: move the domain's DNS to Cloudflare (free) when asked.
5. Remove the domain from Vercel / GitHub Pages so only Cloudflare serves it.

Local test with the Cloudflare runtime: `npx wrangler pages dev . --compatibility-flags nodejs_compat --binding UPSTASH_REDIS_REST_URL=... --binding UPSTASH_REDIS_REST_TOKEN=... --binding ADMIN_PASSWORD=...`

To change the colour palette on the public website, open **Admin → Site content → Website theme**. Choose a palette, check the preview and select **Publish theme**.

## Alternative: one-time setup on Vercel

1. Import this repo at vercel.com/new (Framework: **Other**, no build command).
2. **Storage → Upstash for Redis (free) → Connect** to the project (use prefix `KV`, or any — the code finds it).
3. **Settings → Environment Variables:** add `ADMIN_PASSWORD` (12+ characters). Optional: `ADMIN_SECRET` (long random text).
4. **Deployments → Redeploy.**
5. **Settings → Domains:** add `ashtavakramedia.agency` and `www.ashtavakramedia.agency`, set the DNS records Vercel shows, and **turn off GitHub Pages** (repo Settings → Pages) so the domain points only to Vercel.
6. Log in at `/admin` → **Settings**: fill business details, UPI ID, bank details, GST, invoice prefix and meeting availability.

## Emails (payment requests, tax invoices, progress reports)

On Cloudflare Pages open **Admin → Settings → GoDaddy Titan**. Enter the mailbox password (prefer a dedicated Titan app password) and click **Connect & send test**. After checking the inbox, confirm receipt and select **Use business email everywhere**. Send an external test from **Client emails and alerts** to check delivery. The sender is fixed to the business mailbox using GoDaddy SMTP over TLS on port 465. This is for ordinary transactional mail, subject to Titan limits.

The app stores the credential separately in Redis with AES-GCM encryption. An optional random 32-byte secret in `MAIL_ENCRYPTION_KEY` is recommended. Otherwise the server derives a key from the deployment's `ADMIN_SECRET` or a combination of the original `ADMIN_PASSWORD` and storage token. Use strong, unique deployment secrets. After changing that secret, reconnect Titan. To remove the credential, restore previous addresses and click **Disconnect Titan**. Revoke unused app passwords in Titan too.

The existing Resend integration works for deployments without a saved active Titan connection. No Resend credentials are needed for Titan. There is no automatic retry through Resend on a Titan delivery failure.

Flow: invoice status **Due** → client gets a payment request (services, SAC, charges, GST) → client pays and clicks *I have paid* → you get an alert → **Approve & email invoice** → a numbered GST tax invoice (`AM/2026-27/0001`) is emailed automatically. Same state as your business → CGST + SGST; other states / abroad → IGST (set your state in Settings).

## Daily workflow

- **Meeting booked** → Admin › Meetings → “Create Meet” (opens meet.google.com/new) → paste link → “Save & confirm” → “Send link on WhatsApp / email”. The client also sees a **Join** button in their dashboard.
- **Bill a client** → Admin › Billing › New invoice → status “Due”. The client sees “Pay now” with UPI QR + bank details. When they click “I have paid”, it appears as *Verifying* → “Mark paid” → the payment is added to the Hisab book automatically and the client can download the receipt.
- **Ads data** → Admin › Projects & ads → add campaigns (spend, impressions, clicks, leads…) → tick “Approve & show ad data to client”. (Numbers are entered from Meta Ads Manager / Google Ads; automatic API sync can be added later once those APIs are approved.)
- **Support** → Admin › Live support. Replies appear in the client's dashboard within seconds.
- **Forgotten client password** → Admin › Clients › open client › Reset password → send on WhatsApp.

## Security

- Passwords hashed with scrypt; sessions are random tokens stored hashed in Redis, sent as `HttpOnly; Secure; SameSite=Lax` cookies.
- Same-origin check on every POST (CSRF), rate limits on login, sign-up, forms, chat and booking; honeypots against bots.
- Strict Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, Permissions-Policy (see `vercel.json`).
- All user content rendered with `textContent` / escaping (no HTML injection). Admin pages, dashboard and invoices are `noindex`.

## Performance

No 3D library, no icon font, no Tailwind runtime: compiled CSS (~10 KB gzipped), one SVG sprite, deferred scripts, WebP images, Google Analytics only after consent, Razorpay loaded only on click. Static files are served from Vercel's global CDN.

## Editing styles

```bash
npm install
npm run css
```

## Video Studio (`/admin/editor`)

Multi-track browser editor: trim/split/ripple/snap/markers, transforms, crop, filters & looks, transitions, Ken Burns motion, text presets, voice-over & screen recording, undo/redo, auto-save in the browser, MP4 (H.264) export. Files never leave your computer. Use Chrome or Edge on a laptop.

## Presentations (`/admin/slides`)

PowerPoint-style editor that runs in the browser and saves decks on your computer.

- Templates: agency proposal, monthly ads report, Instagram carousel, client onboarding, blank.
- Text (bold/italic/underline, colours, bullets, numbering), 18 shapes (with text inside), images (upload, paste, drag-drop, crop, filters), tables, charts (column, bar, line, pie, doughnut), icons.
- Drag, resize, rotate with smart guides and grid snapping; align, distribute, layer order, lock; undo/redo; copy/paste; keyboard shortcuts.
- 12 layouts, 8 themes, colour/gradient/image backgrounds, 6 slide sizes (16:9, 4:3, 1:1, 4:5, 9:16, A4).
- Transitions, click-by-click entrance animations, speaker notes, full-screen show and a Presenter view (notes, next slide, timer).
- Export: **PowerPoint .pptx** (editable text, shapes, tables and charts), PDF, PNG, and `.amdeck` backup / import.

## Free-tier notes

- Cloudflare Pages free plan: unlimited bandwidth and requests for static files, 100k function requests per day, commercial use allowed. Vercel **Hobby** is for personal, non-commercial use only — use Vercel **Pro** if you stay there.
- Upstash free tier: 256 MB, 500k commands / month — enough for a growing agency.
- The legal pages are good-faith templates; have them reviewed by a lawyer and add your registered address.

## Creative Studio and social publishing

Open **Admin → Creative studio → Photo & social studio** to design layered photos and create vertical reels. Designs are saved in this browser. Download finished designs as PNG, JPEG or WebP. The Reel Maker renders an uploaded photo or the active design as a 1080 × 1920 clip. An H.264 MP4 encoder is required for social publishing. Use Video Studio for multi-track edits, music and captions.

Social publishing uses Cloudflare Pages, private R2 storage, the existing Redis database and a scheduled Cloudflare Worker. The editor and local exports work before any social accounts are linked.

1. In Cloudflare Pages, bind a private R2 bucket with the name `SOCIAL_MEDIA`. Keep public access to the bucket disabled. The application serves only signed asset URLs to Meta.
2. In the production Pages project add `SOCIAL_MEDIA_SECRET` and `SOCIAL_CRON_SECRET` as separate random secrets of at least 32 characters. Keep social secrets out of Git.
3. Set `META_PAGE_ID` and `META_PAGE_TOKEN` for the Facebook Page. Set `META_INSTAGRAM_ID` and optionally `META_INSTAGRAM_TOKEN` for an Instagram Business account connected through Facebook Login. If the Instagram token is omitted, the publisher uses the Page token. Use Meta app permissions for the connected Page and Instagram account (including `pages_manage_posts`, `pages_read_engagement`, `instagram_basic` and `instagram_content_publish`), and complete any required app review. Only Page content and professional Instagram account content are supported.
4. Optionally set `SOCIAL_OPENAI_API_KEY` as a secret. A supplied brief can draft a caption before scheduling or at dispatch. Override the models and API version with `SOCIAL_OPENAI_MODEL` and `META_GRAPH_VERSION` if needed.
5. From the repository, deploy the cron Worker with `wrangler deploy --config wrangler.social.toml`. Add the same cron secret to the Worker with `wrangler secret put SOCIAL_CRON_SECRET --config wrangler.social.toml`. The Worker has a five-minute trigger and no public route. Verify that **Publisher** receives a scheduler heartbeat.
6. Set `SOCIAL_PUBLISH_ENABLED=yes` in Pages production once the intended accounts, storage and scheduler are ready. Schedule a test item to confirm the platform permissions and resulting post on each account before filling the queue.

The Publisher allows one photo post, reel and photo story per India calendar day. From an MP4 in Reel Maker, **Plan post, reel & story** turns the same design or photo into three assets and schedules them as a batch. Prepare a campaign for a specific day or assign its next available day. Each campaign starts with a photo or design you provide. Instagram timing suggestions use recent likes and comments when the account has enough observations in a time window. Scheduled jobs use unique slots and record platform results. If a public publishing request ends without confirmation, check the connected profile before trying again. Turning off `SOCIAL_PUBLISH_ENABLED` stops dispatch while preserving the queue.
