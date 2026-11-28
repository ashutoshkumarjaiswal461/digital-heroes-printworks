# Digital Heroes Printworks — Multi-Division Web-to-Print Platform

A subscription-free, transactional full-stack web-to-print platform built for **Digital Heroes PRD (Level 2)** running **six print divisions under one roof**:

1. **Labels & Stickers** (`labels-stickers`)
2. **Race & Event Numbers** (`race-event-numbers`)
3. **MTB Boards** (`mtb-boards`)
4. **Stamps** (`stamps`)
5. **Trophies** (`trophies`)
6. **Laser-Cut Work** (`laser-cut-work`)

---

## Key Features Implemented

- **Parameter-Driven Catalogue (§04):** Dynamic `widthMm × heightMm` bounds, presets, orientation swap, substrates, finishes, and hardware cutout clearance zones (`pin eyelets`, `MTB cable-tie slots`, `trophy plinth mount`, `laser M4 bolt holes`) without near-duplicate SKUs.
- **Instant Pricing & Volume Discounts (§05):** Shared deterministic engine (`src/lib/pricing/engine.ts`) computing area-based unit cost, material multipliers, automatic quantity-floor volume discounts (`25+`, `100+`, `250+`, `500+`), VAT breakdown (`20%`), and next-tier savings hints.
- **Safe-Zone Constrained Designer (§06):** Interactive SVG vector studio (`src/components/designer/PrintDesignerCanvas.tsx`) with live bleed/trim/safe-margin/cutout overlays, programmatic safe-zone boundary clamping (`src/lib/print/constraints.ts`), per-placeholder shrink-to-fit + horizontal tracking rules (`src/lib/print/fitting.ts`), logo uploads, finished artwork uploads (`PDF`, `SVG`, `AI`, `PNG`), and automated `0–100` Preflight Scoring.
- **Server-Side Print-File & CSV Variable-Data Engine (§07):**
  - High-resolution vector PDF generation (`pdf-lib` + `@pdf-lib/fontkit` with `MediaBox`, `BleedBox`, `TrimBox`, corner crop marks, and bundled `.ttf` fonts in `src/assets/fonts/`).
  - High-resolution `300 DPI` PNG rasterization (`@resvg/resvg-js`).
  - CSV variable-data merge (`papaparse`) producing both a master multi-page PDF and individual per-row PDF/PNG artwork files packaged inside `OrderID_ProductType_Date_Output/` ZIP archives (`jszip`).
- **Proof Versioning & Strict Approval Gate (§08):** Versioned revisions (`v1`, `v2`, ...) with immutable `proof_logs` audit history, customer Approve / Request Changes actions, and strict server enforcement (`403 APPROVAL_GATE_LOCKED`) preventing production pipeline movement or file download until approved.
- **Customer Dashboard (§10):** Strictly isolated per-user access with all 6 required modules: account/profile settings + email alert log, order history timeline, saved designs with preflight scores, active proofs, 1-click reorder (`POST /api/orders/[id]/reorder`), and downloadable VAT PDF receipts (`GET /api/orders/[id]/invoice`).
- **Admin Production Console (§11):** Searchable job database (status, division, date, query), ready-for-production indicators, pipeline stage controls (`QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED`), production ZIP/PDF/PNG downloads, division throughput & revenue analytics, completed job archive, user management, catalog extensibility, and Xero-ready JSON/CSV accounting exports.

---

## Test Credentials (Evaluator Access)

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Customer** | `alex.rider@trailworks.co.uk` | `PrintHero2026!` | `/dashboard` |
| **Administrator** | `production@digitalheroes.co.in` | `AdminPress2026!` | `/admin` |

One-click evaluator login buttons are also available directly on `/login`.

---

## Local Development

```bash
npm install
npm test        # Vitest suite (pricing, fitting, safe-zone clamping, CSV, PDF/PNG/ZIP, Xero)
npm run lint    # ESLint
npm run build   # Next.js 16 production build
npm run dev     # Starts dev server on http://localhost:3000
```

> **Note on Sandbox Fallback Mode:** When `NEXT_PUBLIC_SUPABASE_URL` is unset during local evaluation, `src/lib/data/repository.ts` uses an isolated local store in `.local-data/` with signed HTTP-only cookies so all workflows remain testable offline. Setting the Supabase environment variables automatically switches authentication, PostgreSQL persistence, RLS, and private Storage buckets to Supabase.

---

## Deploying to a New Supabase Project & New Vercel Account (§15)

1. **Create a new Supabase project** (do not reuse an existing personal project).
2. Run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) in the Supabase **SQL Editor** (creates all tables, auth triggers, strict RLS policies, and the private `customer-uploads` / `production-files` storage buckets).
3. Copy `.env.example` to `.env.local` and fill in your **new Supabase project** URL, anon key, and service-role key (and optional Stripe / SMTP keys).
4. Seed initial divisions, products, templates, gallery items, sample orders, and test users:
   ```bash
   npm run seed
   ```
5. **Deploy to a new Vercel account** (via Vercel Dashboard Git import or `npx vercel --prod`), configuring the exact environment variables from `.env.example` in Vercel Project Settings (never commit `.env.local`).
