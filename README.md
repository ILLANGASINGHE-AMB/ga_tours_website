# GA Tours — Vehicle Rental, Tourism & Event Hire Website

A clean, mobile-first Next.js website and built-in CMS Admin Panel for **GA Tours** (Vehicle Rental, Tourism Transport, and Wedding & Event Hire).

## Features Implemented

### Public Website (SEO Server-Rendered)
- **Home (`/`)** — Dynamic CMS-driven sections in configurable order (Hero, Services, Featured Vehicles, Why Choose Us, About Preview, Customer Feedback, Gallery Preview, Contact Section) with `LocalBusiness` JSON-LD structured data and a subtle loading splash.
- **Rent a Car (`/rent-a-car` & `/rent-a-car/[slug]`)** — Suzuki Wagon R details, eligibility, terms, FAQs, and a WhatsApp / contact inquiry call-to-action.
- **Tourism (`/tourism` & `/tourism/[slug]`)** — Toyota HiAce van & Toyota Aqua hybrid, airport transfers, family trips, day tours, and streamlined trip inquiry form.
- **Wedding & Events (`/wedding-and-events` & `/wedding-and-events/[slug]`)** — Mercedes-Benz sedan & Toyota Prado luxury hire with custom quotation request workflow.
- **Our Fleet (`/our-fleet`)** — Searchable, category-filterable overview of all 6 vehicles.
- **About Us (`/about-us`)**, **Gallery (`/gallery`)** with category filters & lightbox, **Feedback (`/feedback`)** with moderated public submission form, **Contact Us (`/contact-us`)** with embedded map & inquiry form, **Privacy Policy (`/privacy-policy`)**, and **Terms (`/terms`)**.
- **Technical SEO** — Dynamic `/sitemap.xml`, `/robots.txt` (disallowing `/admin` and `/api/`), custom 404 page, and per-page editable metadata.

### Built-in CMS & Admin Panel (`/admin`)
- Protected with server-side HTTP-only signed session cookies (`noindex, nofollow`).
- **Login:** the first account is created from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (see "Deploying on Vercel with Supabase" below). Only when running locally without Supabase and without those variables, a throwaway starter account (`admin@gatours.lk` / `GATours@2026`) is created. It is rejected on the live site.
- **Modules**:
  - **Dashboard** — Live computed metrics from stored database records + recent activity log.
  - **Fleet** — Edit descriptions, pricing, featured/active flags, and archive/restore vehicles.
  - **Homepage & CMS** — Edit hero copy/alignment/CTAs, reorder & publish/hide homepage sections live.
  - **Gallery** — Add, categorize, toggle visibility, and remove photos.
  - **Feedback** — Moderate pending customer reviews (Approve & Publish / Reject).
  - **SEO & Settings** — Update company contact info, WhatsApp numbers per service, and per-page SEO metadata/indexing toggles.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the public website and `http://localhost:3000/admin` for the Admin Panel.

For production:

```bash
npm run build
npm run start
```

## Deploying on Vercel with Supabase

The site keeps all of its content in Supabase (a database table and a photo bucket). Without Supabase it falls back to local files, which is fine on your own computer but is erased on Vercel.

### One-time setup

1. **Create a Supabase project** at supabase.com (the free plan is enough).
2. **Create the table and photo bucket:** Supabase dashboard, SQL Editor, New query. Paste the contents of `supabase/schema.sql` and press Run.
3. **Copy two values** from Project Settings, API: the *Project URL* and the secret *service_role* key. The service_role key is a server-only secret. Never share it and never put it in a variable that starts with `NEXT_PUBLIC_`.
4. **Add environment variables** in Vercel, Project, Settings, Environment Variables (see `.env.example`):

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | the Project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | the service_role key |
   | `ADMIN_EMAIL` | the email you will sign in with |
   | `ADMIN_PASSWORD` | a strong password, at least 10 characters (used once, to create the first account) |
   | `ADMIN_SESSION_SECRET` | a random string of 32+ characters: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

5. **Redeploy.** The first visit creates the starter content in Supabase.
6. **Sign in at `/admin`** and use *Change Password* (bottom of the menu) if you want a different password.

### Moving your local content to Supabase (optional)

To keep what you already edited on your computer, run this once from the project folder, with the same values as above in your terminal:

```
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/migrate-to-supabase.mjs
```

It uploads your photos, moves the content, and sets the admin login to `ADMIN_EMAIL` / `ADMIN_PASSWORD`. It will not overwrite existing cloud data unless you add `--force`.

### Security notes

- The production site refuses to start without `ADMIN_SESSION_SECRET`, and refuses to create the first account without `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- After 5 wrong passwords in 15 minutes, that email and address are locked out for 15 minutes.
- Every admin action that changes data is blocked unless it comes from the site's own pages.
- Changing the password signs out every other device.
- If two people save at the same moment, the last save wins.
