# GA Tours — Vehicle Rental, Tourism & Event Hire Website

A clean, mobile-first Next.js website and built-in CMS Admin Panel for **GA Tours** (Vehicle Rental, Tourism Transport, and Wedding & Event Hire).

## Features Implemented

### Public Website (SEO Server-Rendered)
- **Home (`/`)** — Dynamic CMS-driven sections in configurable order (Hero, Services, Featured Vehicles, Why Choose Us, About Preview, Customer Feedback, Gallery Preview, Contact Section) with `LocalBusiness` JSON-LD structured data and a subtle loading splash.
- **Rent a Car (`/rent-a-car` & `/rent-a-car/[slug]`)** — Suzuki Wagon R 01 & Wagon R 02 details, eligibility, terms, FAQs, and a **5-step booking wizard** (Vehicle → Customer → Rental Details → Private NIC/Passport Upload with previews & consent → Review & Confirm → PDF Summary + WhatsApp Handoff).
- **Tourism (`/tourism` & `/tourism/[slug]`)** — Toyota HiAce van & Toyota Aqua hybrid, airport transfers, family trips, day tours, and streamlined trip inquiry form.
- **Wedding & Events (`/wedding-and-events` & `/wedding-and-events/[slug]`)** — Mercedes-Benz sedan & Toyota Prado luxury hire with custom quotation request workflow.
- **Our Fleet (`/our-fleet`)** — Searchable, category-filterable overview of all 6 vehicles.
- **About Us (`/about-us`)**, **Gallery (`/gallery`)** with category filters & lightbox, **Feedback (`/feedback`)** with moderated public submission form, **Contact Us (`/contact-us`)** with embedded map & inquiry form, **Privacy Policy (`/privacy-policy`)**, and **Terms (`/terms`)**.
- **Technical SEO** — Dynamic `/sitemap.xml`, `/robots.txt` (disallowing `/admin` and `/api/`), custom 404 page, and per-page editable metadata.

### Built-in CMS & Admin Panel (`/admin`)
- Protected with server-side HTTP-only signed session cookies (`noindex, nofollow`).
- **Demo login credentials**:
  - Email: `admin@gatours.lk`
  - Password: `GATours@2026`
- **Modules**:
  - **Dashboard** — Live computed metrics from stored database records + recent activity log.
  - **Bookings** — Search/filter by service & status, status pipeline (`New → Contacted → Quotation Sent → Confirmed → Completed / Cancelled`), internal staff notes, branded PDF download, direct WhatsApp reply, and **auth-gated private document viewer** (`/api/documents/[id]`).
  - **Fleet** — Edit descriptions, pricing, featured/active flags, and archive/restore vehicles.
  - **Homepage & CMS** — Edit hero copy/alignment/CTAs, reorder & publish/hide homepage sections live.
  - **Gallery** — Add, categorize, toggle visibility, and remove photos.
  - **Feedback** — Moderate pending customer reviews (Approve & Publish / Reject).
  - **SEO & Settings** — Update company contact info, WhatsApp numbers per service, and per-page SEO metadata/indexing toggles.
  - **Messages** — Manage contact form inquiries.

## Private Document Handling
- Uploaded NIC/passport documents are stored in `storage/private-documents/` (outside `public/`), never indexed by search engines, never embedded in the generated summary PDF, and served only via authenticated `/api/documents/[id]`.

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
