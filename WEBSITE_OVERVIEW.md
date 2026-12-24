# GA Tours and Rent a Car — Website Overview

## About

**GA Tours and Rent a Car** is a Sri Lanka-based mobility, tourism, and event transportation platform serving **Ambalangoda, Galle, Colombo, Bandaranaike International Airport (CMB), Kandy, Ella, Sigiriya, Nuwara Eliya, Mirissa, Yala**, and islandwide destinations.

The website provides a seamless, inquiry-driven digital experience across desktop and mobile devices—allowing visitors to explore vehicles, discover Sri Lanka travel destinations, browse curated galleries, read verified customer reviews, and send pre-filled WhatsApp inquiries in seconds. A dedicated, password-protected **Admin CMS Panel** lets the team manage every section, vehicle, destination, service, photo, and review live without editing code.

- **Live Website:** `https://www.gatoursandrentacar.com`
- **Admin Portal:** `https://www.gatoursandrentacar.com/admin` *(also accessible via the lock icon in the footer)*


---

## Website Credentials & Official Contact Details


### Admin Portal Access
| Field | Value |
| --- | --- |
| **Portal URL** | `/admin` |
| **Login Email** | Configured via environment variable (`ADMIN_EMAIL`) |
| **Password** | Configured via environment variable (`ADMIN_PASSWORD`, min. 10 characters) |
| **Password Management** | Can be updated anytime inside the Admin Panel (**Change Password**) |

Username: admin@gatours.lk
Password: Abc123+*DE//

### Database Access

Username: gatours77@gmail.com
Password: #GATours@77#


> **Security Note:** Actual login passwords, API keys, and service credentials are never stored in documentation or source code. Keep them strictly inside your server environment configuration.

---

## Website Highlights

### Customer-Facing Experience
- **Cinematic Homepage:** Full-bleed desktop and tailored 3:4 portrait mobile hero slideshows with animated headline transitions and a live trust/status bar (`5+ Vehicles`, `4.9/5 Rating`, `500+ Happy Customers`, `10+ Years Experience`).
- **Our Fleet Showcase (`/our-fleet`):** Interactive vehicle showroom supporting transparent PNG/WebP vehicle cutouts, brand eyebrow, oversized backdrop wordmark, full specifications, and dedicated vehicle detail pages.
- **Core Services:**
  - **Rent a Car (`/rent-a-car`):** Self-drive compact cars with interactive vehicle switcher and guided WhatsApp reservation flow.
  - **Tourism Transport (`/tourism`):** Vehicle showcase, editable **"Your Journey, Your Way"** service cards, horizontal **"Where Would You Like to Go?"** destination rail, and private tour inquiry form.
  - **Wedding & Events (`/wedding-and-events`):** Luxury bridal and executive vehicle showcase with tailored event quotation flow.
  - **Custom Service Pages (`/services/[slug]`):** Dynamically rendered for any new service added via the Admin Panel.
- **Explore Sri Lanka & Destinations (`/destinations`):** Responsive 4-column destination grid with smooth shared-element flying-photo opening and closing animations, standalone SEO-friendly `/destinations/[slug]` pages, region overview copy, travel highlights, nearby attractions, and hero banners.
- **Company Gallery & Moments (`/gallery`, `/gallery/[slug]`):** Category-filtered photo gallery (**Vehicles**, **Tourism**, **Weddings**, **Events**, **Company**) plus curated Moments collections with dedicated collection pages.
- **About Page (`/about`):** Company story, service coverage card, stat highlights, and an **interactive animated 5-photo stack** supporting click/tap, swipe, arrow navigation, keyboard controls, and dot indicators.
- **Customer Feedback (`/feedback` & Homepage Carousel):** Star-rated review submission form capturing name, email, location, service used, rating, and message—plus an **auto-sliding animated review carousel** above the homepage footer displaying approved reviews.
- **Quick Contact & WhatsApp Integration:** Floating bottom-right animated pulse button expanding to **Facebook**, **Gmail**, **WhatsApp**, and **Phone Call** icons on both desktop and mobile, alongside guided inquiry forms that send structured booking messages straight to WhatsApp.
- **Search Engine Optimization (SEO):** Semantic heading hierarchy, clean URLs, canonical tags, custom Open Graph preview card (`/images/og-preview.jpg`), dynamic `sitemap.xml` & `robots.txt`, JSON-LD structured data (`AutoRental`, `TravelAgency`, `LocalBusiness`, `OfferCatalog`, `WebSite`, `FAQPage`), and security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`).

### Admin CMS Panel (`/admin`)
Clean, crisp white dashboard interface with mobile-responsive drawer navigation and full real-time management:
- **Dashboard Overview:** Live counts for active vehicles, services, destinations, and visible gallery photos, plus recent activity logs.
- **Fleet Management:** Add, edit, archive, reorder, feature, and delete vehicles; upload standard and transparent cutout photos with checkerboard preview; edit brand eyebrow, backdrop word, tagline, descriptions, specs, and pricing.
- **Services Management:** Add, edit, reorder, and delete core or custom service pages with photo upload.
- **Tourism Cards Management:** Add, edit, reorder, and delete **"Your Journey, Your Way"** cards shown on `/tourism` (automatically synced with the inquiry Trip Type selector).
- **Explore Sri Lanka & Destinations Management:** Edit the homepage section heading and button label plus add, edit, reorder, upload card/hero banner photos, and delete destination records.
- **Gallery Management:** Single or bulk photo uploads, inline title/caption/category/SEO alt editing, photo replacement, visibility/featured toggles, and deletion.
- **About Management:** Edit story copy, eyebrow, headline, button labels, stats (up to 6), and interactive photo stack (up to 5 photos with reorder, replace, alt text, and delete).
- **Homepage & CMS / Appearance / Pages & Sections:** Manage hero slides, scroll story, marquee items, navigation links, Moments collections (with nested photo title/caption/alt editing), theme colors, and fixed site images with Draft/Preview/Publish/Rollback support.
- **Feedback Moderation:** Inspect submitted reviews (including private reviewer email), approve & publish, reject/hide, or permanently delete.
- **SEO & Settings:** Update company contact details, WhatsApp numbers, social links, business hours, address, and per-page SEO metadata.
- **Automatic Media Cleanup:** Deleting or replacing any photo in the Admin Panel automatically cleans up unused image files from cloud object storage.

---

## Database

The website is backed by a normalized **PostgreSQL relational database** paired with a public **cloud object media bucket** (`media`, supporting JPG, PNG, and WebP images up to 8 MB).

### Security & Access Control
- **Row-Level Security (RLS)** is enabled on every table.
- Public visitors never have direct database write access or access to private columns (such as reviewer email addresses).
- All writes and administrative queries execute exclusively on the server using a privileged server-side service role.
- Reviewer email addresses are strictly stripped before serving feedback data to public pages.
- Automatic `updated_at` triggers maintain audit timestamps across all tables using a `SECURITY INVOKER` trigger function (`set_updated_at()`).

### Core Tables

| Table | Primary Key | Purpose | Key Columns |
| --- | --- | --- | --- |
| `site_data` | `key` | Global site configuration, contact settings, navigation, homepage CMS, appearance, SEO metadata, admin auth hashes, and activity logs | `key`, `value` (`jsonb`), `updated_at` |
| `vehicles` | `id` (`slug` unique) | Fleet catalog powering `/our-fleet`, `/rent-a-car`, `/tourism`, and `/wedding-and-events` | `id`, `slug`, `name`, `short_name`, `service`, `category_label`, `manufacturer`, `backdrop_word`, `tagline`, `description`, `starting_price`, `price_unit`, `image_url`, `cutout_image_url`, `gallery_images` (`jsonb`), `features` (`jsonb`), `specs` (`jsonb`), `featured`, `active`, `archived`, `sort_order` |
| `services` | `slug` | Main and custom service pages (`/rent-a-car`, `/tourism`, `/wedding-and-events`, `/services/[slug]`) | `slug`, `title`, `short_title`, `badge`, `summary`, `description`, `image_url`, `highlights` (`jsonb`), `use_cases` (`jsonb`), `requirements` (`jsonb`), `whatsapp_number`, `cta_label`, `href`, `sort_order` |
| `tourism_cards` | `id` | **"Your Journey, Your Way"** service cards on `/tourism` | `id`, `title`, `trip_type`, `description`, `image_url`, `sort_order` |
| `destinations` | `slug` | Sri Lanka destinations shared across Home, `/destinations`, `/destinations/[slug]`, and `/tourism` | `slug`, `name`, `area`, `description`, `image_url`, `hero_image_url`, `highlights` (`jsonb`), `nearby` (`jsonb`), `sort_order` |
| `explore_section` | `id` (`'default'`) | Single-row configuration for the homepage **"Explore Sri Lanka"** section header | `id`, `heading`, `view_all_label`, `updated_at` |
| `about_section` | `id` (`'default'`) | Single-row configuration for `/about` copy, stats, and interactive photo stack (enforced max 5 photos via `CHECK` constraint) | `id`, `eyebrow`, `headline`, `story`, `coverage_title`, `cta_label`, `stats` (`jsonb`), `photos` (`jsonb`), `updated_at` |
| `gallery_items` | `id` | Company gallery photos and category collections (`/gallery`, `/gallery/[slug]`) | `id`, `title`, `caption`, `category`, `image_url`, `alt_text`, `featured`, `visible`, `sort_order` |
| `feedbacks` | `id` | Customer reviews submitted on `/feedback` and showcased in the homepage auto-slider | `id`, `name`, `email`, `location`, `service`, `rating` (1–5), `feedback`, `status` (`Pending` / `Approved` / `Rejected`), `published`, `consent_given`, `created_at`, `updated_at` |

### Indexing & Schema Management
- Dedicated sort and lookup indexes accelerate public rendering on `vehicles`, `services`, `tourism_cards`, `destinations`, `gallery_items`, and `feedbacks`.
- All schema changes are idempotent (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`) so updates can be safely re-applied without overwriting live content.
- Incremental schema updates are maintained as separate numbered SQL migration files inside the repository's migrations directory:
  1. Base schema setup (`site_data`, `gallery_items`, `vehicles`, `services`, `destinations`, `media` bucket, triggers)
  2. `20261224_01_tourism_cards.sql` — `tourism_cards` table & seed data
  3. `20261224_02_explore_section.sql` — `explore_section` configuration table
  4. `20261224_03_about_section.sql` — `about_section` table with 5-photo stack constraint
  5. `20261224_04_hero_stats.sql` — hero status bar metrics update
  6. `20261224_05_contact_details.sql` — official contact & WhatsApp configuration update
  7. `20261224_06_feedbacks.sql` — `feedbacks` table with name, email, feedback, and star rating
