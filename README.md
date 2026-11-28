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

## One-time setup on Vercel

1. Import this repo at vercel.com/new (Framework: **Other**, no build command).
2. **Storage → Upstash for Redis (free) → Connect** to the project (use prefix `KV`, or any — the code finds it).
3. **Settings → Environment Variables:** add `ADMIN_PASSWORD` (12+ characters). Optional: `ADMIN_SECRET` (long random text).
4. **Deployments → Redeploy.**
5. **Settings → Domains:** add `ashtavakramedia.agency` and `www.ashtavakramedia.agency`, set the DNS records Vercel shows, and **turn off GitHub Pages** (repo Settings → Pages) so the domain points only to Vercel.
6. Log in at `/admin` → **Settings**: fill business details, UPI ID, bank details, GST, invoice prefix and meeting availability.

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

## Free-tier notes

- Vercel **Hobby** is free but its terms are for personal, non-commercial use; a business site should use Vercel **Pro** or move to **Cloudflare Pages** (free, commercial use allowed).
- Upstash free tier: 256 MB, 500k commands / month — enough for a growing agency.
- The legal pages are good-faith templates; have them reviewed by a lawyer and add your registered address.
