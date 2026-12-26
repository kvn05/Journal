# Folio — Personal Daily Journal PWA

A private, mobile-first **Daily Journal Progressive Web App (PWA)** built with Next.js (App Router), Tailwind CSS, MongoDB (Mongoose), and Cloudinary (`type: "authenticated"`).

## Features

- **Calendar-first home** with monthly indicator dots (tinted by mood), photo dots, quick **Today** jump, and recent entries list.
- **Distraction-free Markdown editor** with Write / Preview toggle, subtle toolbar, mood selector, custom tags (`#travel`, `#work`, `#family`), debounced auto-save, explicit **Save** button, and saved timestamp.
- **Smart search & context recall** combining MongoDB compound **text indexes** (`title`, `content`, `tags`), escaped **partial/regex fallback**, direct date lookup, date-range filters, mood & tag filters, highlighted snippets, and photo thumbnails.
- **Private photo attachments (Cloudinary `authenticated`):**
  - Client-side Canvas compression (max `1600px`, quality `0.8`, JPEG) before upload to save Cloudinary free-tier credits.
  - Protected `POST /api/images/sign` returns a cryptographic direct-upload signature (`folder: journal/YYYY-MM-DD`, `type: "authenticated"`) without ever exposing `CLOUDINARY_API_SECRET`.
  - `POST /api/images/register` verifies the uploaded asset directly with Cloudinary's API before saving metadata (`publicId`, `folder`, `format`, `width`, `height`, `createdAt`) in MongoDB.
  - Signed delivery URLs generated on demand in **two fixed sizes** (`w_400,h_400,c_fill` thumbnail and `w_1600,c_limit` full view) to conserve transformation credits.
  - Full-screen lightbox viewer with keyboard navigation and dual delete (`cloudinary.uploader.destroy(..., { type: "authenticated", invalidate: true })` + MongoDB `$pull`).
- **Single-user PIN authentication** with constant-time SHA-256 verification and HTTP-only `HS256` JWT session cookies (`jose`).
- **Warm notebook aesthetic** with Light / Dark / System mode toggle, mobile bottom navigation (**Calendar**, **Today**, **Search**, **Settings**), and desktop top navigation.
- **Ownership & backup:** one-click **Export to JSON** and **Export to Markdown** plus entry/photo/tag/streak counters.
- **Installable PWA:** `manifest.json`, generated PNG & SVG icons, service worker (`sw.js`) that safely caches only the app shell (never `/api/*` or private Cloudinary URLs), offline fallback page, and install prompt.

---

## Project Structure

```text
daily-journal-pwa/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── login/route.ts       # PIN verification + HTTP-only JWT cookie
│   │   │   ├── logout/route.ts      # Clear session cookie
│   │   │   └── session/route.ts     # Session & config health check
│   │   ├── entries/
│   │   │   ├── route.ts             # GET month summaries & recent entries
│   │   │   └── [date]/route.ts      # GET (with signed URLs), PUT upsert, DELETE
│   │   ├── export/route.ts          # GET JSON / Markdown backup download
│   │   ├── images/
│   │   │   ├── route.ts             # DELETE from Cloudinary + MongoDB
│   │   │   ├── register/route.ts    # Verify uploaded asset & persist metadata
│   │   │   └── sign/route.ts        # Sign direct authenticated Cloudinary upload
│   │   ├── search/route.ts          # Text index + partial regex + date range
│   │   └── stats/route.ts           # Entry/photo/tag counts + streak
│   ├── entry/[date]/page.tsx        # Daily Journal Editor
│   ├── login/page.tsx               # Private PIN unlock screen
│   ├── search/page.tsx              # Smart Search page
│   ├── settings/page.tsx            # Theme, stats, export, PWA install, sign out
│   ├── today/page.tsx               # Local-timezone redirect to /entry/YYYY-MM-DD
│   ├── globals.css                  # Warm light/dark theme tokens & prose styles
│   ├── layout.tsx                   # Fonts, PWA meta tags, Theme & PWA providers
│   └── page.tsx                     # Calendar-first home screen
├── components/
│   ├── AppShell.tsx                 # Header + mobile bottom nav + install banner
│   ├── CalendarHome.tsx             # Monthly calendar + day preview + recent list
│   ├── JournalEditor.tsx            # Markdown editor, mood, tags, auto-save
│   ├── LoginView.tsx                # PIN lock screen UI
│   ├── MarkdownPreview.tsx          # Safe GFM Markdown renderer
│   ├── PhotoAttachments.tsx         # Compress, sign, upload, grid, lightbox, delete
│   ├── PwaManager.tsx               # SW registration & beforeinstallprompt context
│   ├── SearchView.tsx               # Search bar, filters, highlighted results
│   ├── SettingsView.tsx             # Export, theme, stats, install, lock
│   └── ThemeProvider.tsx            # Light / Dark / System theme manager
├── lib/
│   ├── auth.ts                      # Timing-safe PIN + jose JWT cookies
│   ├── cloudinary.ts                # Server-only Cloudinary v2 authenticated helper
│   ├── dates.ts                     # Local YYYY-MM-DD helpers & validation
│   ├── image-compress.ts            # Client-side Canvas compressor (1600px, q=0.8)
│   ├── mongodb.ts                   # Cached Mongoose connection (M0-friendly)
│   ├── server-guard.ts              # Server Component auth redirect helper
│   └── types.ts                     # Shared DTOs & mood definitions
├── models/
│   └── JournalEntry.ts              # Mongoose schema + compound text index
├── public/
│   ├── icons/                       # icon-192, icon-512, maskable, apple-touch, svg
│   ├── manifest.json                # Web app manifest
│   ├── offline.html                 # Clean offline fallback page
│   └── sw.js                        # Safe shell-only service worker
├── scripts/
│   └── generate-icons.mjs           # Zero-dependency PNG icon generator
├── .env.example
├── next.config.ts
├── postcss.config.mjs
└── tsconfig.json
```

---

## Step-by-Step Setup

### Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. Generate a strong `JWT_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. Fill in `APP_PIN`, `JWT_SECRET`, `MONGODB_URI`, and your Cloudinary keys in `.env.local`.
5. Run locally:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`. (Note: the service worker registers in production builds via `npm run build && npm start`.)

---

### 1. Connect MongoDB Atlas Free Tier (M0 — 512 MB)

1. Sign up or log in at https://www.mongodb.com/cloud/atlas and create a free **M0 Shared** cluster.
2. Under **Database Access**, add a database user with a strong password and **Read and write to any database** role.
3. Under **Network Access**, add `0.0.0.0/0` (required for serverless deployments like Vercel; your connection string and password still protect the cluster).
4. Click **Connect → Drivers → Node.js** and copy your connection string:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/daily-journal?retryWrites=true&w=majority
   ```
   Replace `<username>`, `<password>`, and include `/daily-journal` as the database name.
5. **Why it stays within 512 MB:** Only text, tags, dates, and tiny Cloudinary metadata objects (`publicId`, `folder`, `format`, `width`, `height`) are stored—never base64 or binary images.

---

### 2. Set Up Cloudinary Free Tier (25 Credits/Month — Private Authenticated Photos)

1. Create a free account at https://cloudinary.com/.
2. Open the **Dashboard** (or **Settings → API Keys**) and note:
   - **Cloud Name** → `CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`
3. **Keep `CLOUDINARY_API_SECRET` strictly server-side:**
   - Never prefix it with `NEXT_PUBLIC_`.
   - Only `lib/cloudinary.ts` reads it, and only API routes import `lib/cloudinary.ts`.
   - The browser receives only a short-lived cryptographic signature from `POST /api/images/sign`.
4. **How privacy works:**
   - Uploads specify `type: "authenticated"` and are saved into `journal/YYYY-MM-DD/`.
   - Standard unsigned URLs return `401/404` if someone tries to guess them.
   - Only your authenticated backend generates signed delivery URLs (`sign_url: true`, `type: "authenticated"`) for two fixed sizes (`400×400` grid thumbnail and `1600px` full view) to conserve monthly transformation credits.

---

### 3. Deploy Free on Vercel & Install as a PWA

1. Push this repository to GitHub (make sure `.env.local` is ignored—it already is in `.gitignore`).
2. Import the repo into https://vercel.com/.
3. Under **Project Settings → Environment Variables**, add:
   - `MONGODB_URI`
   - `APP_PIN`
   - `JWT_SECRET`
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
4. Click **Deploy**. HTTPS is enabled automatically, so HTTP-only `Secure` cookies, camera access, and the PWA service worker work out of the box.

#### Install on Android (Chrome)
1. Visit your deployed `https://...vercel.app` URL in Chrome.
2. Tap the **Install** banner at the top (or **Settings → Install App**, or Chrome menu `⋮` → **Install app**).
3. Folio appears on your home screen as a full-screen standalone app.

#### Install on iOS / iPadOS (Safari)
1. Open your deployed `https://...vercel.app` URL in **Safari**.
2. Tap the **Share** icon → **Add to Home Screen** → **Add**.
3. Launch Folio from your home screen with full-screen warm paper UI and safe-area insets.
