# Architecture & PRD Ambiguity Resolutions

This document records system design decisions and explicit resolutions for areas where the Digital Heroes PRD (Level 2) leaves implementation choices open.

## 1. Resolving PRD Ambiguities

1. **Parameter-Driven Pricing Model (§04 & §05):**
   - Instead of per-size SKUs, each product specifies `[minWidthMm..maxWidthMm]`, `[minHeightMm..maxHeightMm]`, `minUnitPrice`, `ratePerSqCm`, material multipliers, per-unit finish addons, and volume-discount quantity floors (`src/lib/pricing/engine.ts`).
   - **Tax Display:** All quotes display **Net Unit Price**, **Volume Discount %**, **Net Subtotal**, **20% UK VAT**, and **VAT-Inclusive Total** in `GBP` (`£`).
2. **"Score / Configuration of Saved Designs" (§10):**
   - Interpreted as a deterministic **0–100 Print-Readiness Preflight Score** (`src/lib/print/constraints.ts`) evaluating: Safe-Zone Compliance (`35 pts`), Hardware Cutout Clearance (`20 pts`), Per-Placeholder Font Fitting (`20 pts`), and Bleed / Target DPI Resolution (`25 pts`), stored alongside the saved configuration JSON.
3. **Dynamic Resizing & Hardware Cutouts (§04 & §06):**
   - Products like Race Bibs (4 corner pin eyelets), MTB Boards (3 upper cable-tie slots), Trophies (22mm bottom plinth seat), and Laser Plaques (4 M4 bolt holes) use edge-anchored `getScaledCutouts()` logic so mounting holes stay at physical edge offsets when dimensions are dynamically resized.
4. **Cross-Platform Deterministic Print Rendering (§07):**
   - Six open-source `.ttf` fonts (`Inter`, `Space Grotesk`, `JetBrains Mono`, `Instrument Serif`) are bundled in `src/assets/fonts/` and mirrored in `public/fonts/`. Both browser SVG preview and server-side PDF (`pdf-lib`) / 300 DPI PNG (`@resvg/resvg-js`) use the identical `solveTextFitting()` algorithm (`src/lib/print/fitting.ts`), guaranteeing WYSIWYG parity across Windows and Vercel Linux serverless environments.
5. **Payment & Email Sandbox Modes (§05 & §13):**
   - Stripe PaymentIntents (`STRIPE_SECRET_KEY`) and SMTP Nodemailer (`SMTP_HOST/USER/PASS`) activate automatically when credentials exist; otherwise, an integrated PCI Test Card flow and persistent `email_logs` table record transactions and dispatched email previews cleanly for evaluation.
6. **Xero Accounting Shape (§05 & §14):**
   - Every order stores an `ACCREC` `xeroPayload` invoice object (`src/lib/integrations/xero.ts`) and exports single-order or batch Xero-compatible CSVs from the Admin Console.

## 2. Security & Role Separation (§03 & §10)

- **Supabase RLS (`supabase/migrations/001_initial_schema.sql`):**
  - `orders`, `saved_designs`, `proofs`, and `proof_logs` are strictly scoped to `auth.uid() = user_id` or `public.is_admin()`.
  - `production_files` table and `production-files` storage bucket are locked exclusively to `public.is_admin()`.
- **API Gate Enforcement:**
  - `/api/orders/[id]` never returns `productionFiles` for `customer` role.
  - `/api/admin/**` routes reject non-admin callers with `403 Forbidden`.
  - `/api/admin/orders/[id]/production-files` and `/api/admin/orders/[id]/status` (`PRODUCTION`/`COMPLETED`) reject locked orders (`productionUnlocked === false`) with `403 APPROVAL_GATE_LOCKED` / `400`.

## 3. Scalability Paths (§14)

- **New Divisions & Products:** Stored in `divisions` and `products` tables and editable at runtime from `/admin` (`Divisions & Products` tab) without code changes.
- **Corporate / Multi-Account Ordering:** Schema includes `organizations` table and `organization_id` foreign keys on `profiles` and `orders`.
- **Mobile App Readiness:** All domain logic resides in pure JSON REST routes under `/api/*` and shared isomorphic packages under `src/lib/*`.
