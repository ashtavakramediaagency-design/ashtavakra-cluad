# Ashtavakra Media — Website + Admin Dashboard

Live site: https://ashtavakramedia.agency  ·  Admin: https://ashtavakramedia.agency/admin

- **Website** (`index.html`): English, 3D Three.js hero, glow/tilt animations, services, Google Ads, WhatsApp API, reviews, contact form, Razorpay payment button, Google Analytics.
- **Admin dashboard** (`admin/index.html`): password login, see/search/export leads, update lead status + private notes, approve reviews, edit site text (offer bar, hero, numbers, contact details) without touching code.
- **Backend** (`api/`): Vercel serverless functions. Data is stored in a free Upstash Redis database.

No build step: Vercel serves the files as they are.

## Folder structure

```
index.html            Main website
admin/index.html      Admin dashboard (/admin)
api/_lib.js           Shared helpers (database, auth, default content)
api/content.js        GET  /api/content  – public site text + approved reviews
api/lead.js           POST /api/lead     – saves contact/project form
api/feedback.js       POST /api/feedback – saves star rating (needs approval)
api/admin.js          POST /api/admin    – all admin actions (password protected)
assets/site.css       Compiled Tailwind CSS (regenerate with `npm run css`)
vercel.json           Clean URLs + security headers
```

## Deploy on Vercel (free) — one-time setup

1. **Import the repo** — go to https://vercel.com/new, sign in with GitHub, pick
   `ashtavakra-cluad`, Framework Preset **Other**, leave build settings empty, click **Deploy**.
2. **Add the free database** — in the Vercel project open **Storage → Create Database →
   Upstash for Redis** (Free plan) → **Connect** it to this project. This sets
   `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically.
3. **Set the admin password** — **Settings → Environment Variables**, add:
   - `ADMIN_PASSWORD` = a strong password (12+ characters)
   - `ADMIN_SECRET` = any long random text (keeps logins valid even if you change the password; optional)
4. **Redeploy** — **Deployments → ⋯ → Redeploy** so the new variables are picked up.
5. **Connect your domain** — **Settings → Domains → Add** `ashtavakramedia.agency` (and
   `www.ashtavakramedia.agency`). Vercel shows the DNS records to add at your domain registrar
   (usually an `A` record `76.76.21.21` for the root and a `CNAME` `cname.vercel-dns.com` for `www`).
   Remove the old GitHub Pages DNS records, and turn off GitHub Pages in the repo settings.

After that, every push to the `main` branch redeploys the site automatically.

## Using the admin dashboard

Open `/admin`, log in with `ADMIN_PASSWORD`.

| Tab | What you can do |
| --- | --- |
| Leads | Every form submission. Search, filter by status, WhatsApp/call in one tap, add private notes, export CSV. |
| Reviews | Star ratings from the site. Nothing is public until you click **Approve & show**. |
| Site Content | Offer bar on/off + text, hero headline, the 4 animated numbers, phone/WhatsApp/email/Instagram/LinkedIn. Changes go live within ~30 seconds. |

| World Clock | Analog + digital clocks for any city, working-hours indicator, and a meeting planner that converts an IST time for every city. Your city list is remembered in this browser. |
| Video Studio | Opens `/admin/editor` — a full video editor (see below). |

Forms still open WhatsApp with the visitor's details, so you never miss a lead even if the database is down.

## Video Studio (`/admin/editor`)

A browser-based video editor. Files are **never uploaded** — editing, saving and exporting all happen on your
computer, so it costs nothing on free hosting. Use **Chrome or Edge on a laptop/desktop** for the best results.

- **Timeline:** unlimited video/overlay and audio tracks, drag to move (also between tracks), drag edges to trim,
  snapping, markers, zoom, track hide/mute/lock, undo/redo (150 steps), copy/paste, duplicate.
- **Editing:** split, delete, ripple delete, freeze frame, detach audio, speed 0.25×–4×, volume up to 200%, audio fade in/out.
- **Visuals:** position, scale, rotation, opacity, flip, crop, fit/fill/stretch, blend modes, drag-to-move in the preview.
- **Colour & effects:** 10 one-click looks (Vivid, Cinematic, B&W, Vintage…), brightness, contrast, saturation, hue,
  blur, grayscale, sepia, invert, vignette.
- **Animation:** in/out transitions (fade, slide, zoom, wipe, blur, spin, typewriter) and Ken Burns zoom/pan motion.
- **Text:** 10 presets (title, lower third, caption, call-to-action…), 12 fonts, colour, outline, background box, shadow, spacing.
- **Formats:** 16:9, 9:16 (Reels/Shorts), 1:1, 4:5, 4:3, 21:9 at 24/25/30/60 fps.
- **Record:** voice-over from the microphone straight onto the timeline, and screen recording.
- **Export:** MP4 (H.264) in Chrome/Edge, 720p or full resolution, three quality levels; save any frame as PNG.
- **Auto-save:** the project and media are kept in this browser (IndexedDB) and restored when you come back.

Limits: export runs in real time (keep the tab visible), and very large projects depend on your computer's memory.
Pro-only features such as green-screen keying, motion tracking and multi-cam are not included.

## Editing the design

Edit the HTML directly. If you add or change Tailwind classes, rebuild the CSS:

```bash
npm install
npm run css
```

## Free-tier notes

- Vercel **Hobby** plan is free but its terms say it is for personal, non-commercial use.
  For a business site the compliant options are Vercel **Pro**, or moving to **Cloudflare Pages**
  (free plan allows commercial use).
- Upstash Redis free tier: 256 MB storage and 500,000 commands per month — far more than this site needs.
