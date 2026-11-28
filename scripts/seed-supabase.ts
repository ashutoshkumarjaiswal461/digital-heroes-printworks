/**
 * Idempotent Supabase Seeder for Digital Heroes Printworks
 * Run after applying supabase/migrations/001_initial_schema.sql on a new Supabase project:
 *   npm run seed
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import WebSocket from "ws";

if (typeof globalThis.WebSocket === "undefined") {
  (globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = WebSocket;
}

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();
import {
  SEED_DIVISIONS,
  SEED_EMAIL_LOGS,
  SEED_GALLERY,
  SEED_ORDERS,
  SEED_ORGANIZATIONS,
  SEED_PRODUCTS,
  SEED_PROOF_LOGS,
  SEED_PROOFS,
  SEED_SAVED_DESIGNS,
  SEED_STATUS_LOGS,
  SEED_TEMPLATES,
  SEED_USERS,
} from "../src/lib/data/seed";

async function main() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!rawUrl || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment."
    );
    process.exit(1);
  }

  const url = new URL(rawUrl).origin;

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const must = (label: string, res: { error: { message: string } | null }) => {
    if (res.error) {
      throw new Error(`${label}: ${res.error.message}`);
    }
  };

  console.log("1. Seeding organizations...");
  must(
    "organizations",
    await supabase.from("organizations").upsert(
      SEED_ORGANIZATIONS.map((o) => ({
        id: o.id,
        name: o.name,
        billing_email: o.billingEmail,
        vat_number: o.vatNumber,
        account_code: o.accountCode,
        discount_bonus_percent: o.discountBonusPercent,
        created_at: o.createdAt,
      }))
    )
  );

  console.log("2. Seeding Supabase Auth users & profiles...");
  const userIdMap = new Map<string, string>();
  const { data: existingList } = await supabase.auth.admin.listUsers();

  for (const u of SEED_USERS) {
    const existing = existingList?.users.find(
      (eu) => eu.email?.toLowerCase() === u.email.toLowerCase()
    );
    let authUserId = existing?.id;

    if (!authUserId) {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: u.email,
        password: u.password,
        email_confirm: true,
        user_metadata: {
          full_name: u.fullName,
          company_name: u.companyName || "",
          role: u.role,
        },
      });
      if (error) {
        console.error(`Failed creating auth user ${u.email}:`, error.message);
        continue;
      }
      authUserId = created.user.id;
    }

    userIdMap.set(u.id, authUserId);

    must(
      `profiles (${u.email})`,
      await supabase.from("profiles").upsert({
        id: authUserId,
        email: u.email,
        full_name: u.fullName,
        role: u.role,
        company_name: u.companyName || "",
        vat_number: u.vatNumber || "",
        phone: u.phone || "",
        organization_id: u.organizationId ?? null,
        status: u.status,
        created_at: u.createdAt,
      })
    );
  }

  console.log("3. Seeding 6 divisions & parameter-driven products...");
  must(
    "divisions",
    await supabase.from("divisions").upsert(
      SEED_DIVISIONS.map((d) => ({
        id: d.id,
        slug: d.slug,
        name: d.name,
        code: d.code,
        tagline: d.tagline,
        description: d.description,
        lead_time_days: d.leadTimeDays,
        accent_hex: d.accentHex,
        sort_order: d.sortOrder,
        is_active: d.isActive,
      }))
    )
  );

  must(
    "products",
    await supabase.from("products").upsert(
      SEED_PRODUCTS.map((p) => ({
        id: p.id,
        division_id: p.divisionId,
        division_slug: p.divisionSlug,
        slug: p.slug,
        name: p.name,
        summary: p.summary,
        min_width_mm: p.minWidthMm,
        max_width_mm: p.maxWidthMm,
        min_height_mm: p.minHeightMm,
        max_height_mm: p.maxHeightMm,
        default_width_mm: p.defaultWidthMm,
        default_height_mm: p.defaultHeightMm,
        bleed_mm: p.bleedMm,
        safe_margin_mm: p.safeMarginMm,
        dpi_target: p.dpiTarget,
        min_unit_price: p.minUnitPrice,
        rate_per_sq_cm: p.ratePerSqCm,
        setup_fee: p.setupFee,
        vat_rate: p.vatRate,
        supports_variable_data: p.supportsVariableData,
        supports_upload: p.supportsUpload,
        cutout_zones: p.cutoutZones,
        preset_sizes: p.presetSizes,
        volume_tiers: p.volumeTiers,
        materials: p.materials,
        finishes: p.finishes,
        is_active: p.isActive,
      }))
    )
  );

  console.log("4. Seeding templates & work gallery...");
  must(
    "templates",
    await supabase.from("templates").upsert(
      SEED_TEMPLATES.map((t) => ({
        id: t.id,
        product_id: t.productId,
        division_slug: t.divisionSlug,
        name: t.name,
        description: t.description,
        default_width_mm: t.defaultWidthMm,
        default_height_mm: t.defaultHeightMm,
        background_color: t.backgroundColor,
        elements: t.elements,
        sample_csv: t.sampleCsv ?? null,
        is_active: t.isActive,
      }))
    )
  );

  must(
    "gallery_items",
    await supabase.from("gallery_items").upsert(
      SEED_GALLERY.map((g, idx) => ({
        id: g.id,
        division_slug: g.divisionSlug,
        product_slug: g.productSlug,
        title: g.title,
        client_label: g.clientLabel,
        dimensions_label: g.dimensionsLabel,
        width_mm: g.widthMm,
        height_mm: g.heightMm,
        material_label: g.materialLabel,
        finish_label: g.finishLabel,
        quantity_label: g.quantityLabel,
        spec_highlight: g.specHighlight,
        accent_color: g.accentColor,
        background_color: g.backgroundColor,
        preview_elements: g.previewElements,
        sort_order: idx + 1,
      }))
    )
  );

  const mapUid = (seedId: string) => userIdMap.get(seedId) || seedId;

  console.log("5. Seeding saved designs, sample orders, proofs & logs...");
  must(
    "saved_designs",
    await supabase.from("saved_designs").upsert(
      SEED_SAVED_DESIGNS.map((sd) => ({
        id: sd.id,
        user_id: mapUid(sd.userId),
        product_id: sd.productId,
        product_name: sd.productName,
        division_slug: sd.divisionSlug,
        template_id: sd.templateId ?? null,
        title: sd.title,
        config: sd.config,
        design: sd.design,
        preflight_score: sd.preflightScore,
        preflight_report: sd.preflightReport,
        preview_svg: sd.previewSvg,
        created_at: sd.createdAt,
        updated_at: sd.updatedAt,
      }))
    )
  );

  must(
    "orders",
    await supabase.from("orders").upsert(
      SEED_ORDERS.map((o) => ({
        id: o.id,
        order_number: o.orderNumber,
        user_id: mapUid(o.userId),
        customer_email: o.customerEmail,
        customer_name: o.customerName,
        organization_id: o.organizationId ?? null,
        product_id: o.productId,
        product_name: o.productName,
        division_slug: o.divisionSlug,
        job_title: o.jobTitle,
        status: o.status,
        payment_status: o.paymentStatus,
        payment_provider: o.paymentProvider,
        payment_intent_id: o.paymentIntentId,
        config: o.config,
        design: o.design,
        pricing: o.pricing,
        preflight_report: o.preflightReport,
        variable_row_count: o.variableRowCount,
        shipping_address: o.shippingAddress,
        xero_payload: o.xeroPayload,
        xero_sync_status: o.xeroSyncStatus,
        production_unlocked: o.productionUnlocked,
        approved_proof_version: o.approvedProofVersion,
        latest_proof_version: o.latestProofVersion,
        output_folder_name: o.outputFolderName,
        created_at: o.createdAt,
        updated_at: o.updatedAt,
      }))
    )
  );

  must(
    "proofs",
    await supabase.from("proofs").upsert(
      SEED_PROOFS.map((p) => ({
        id: p.id,
        order_id: p.orderId,
        version: p.version,
        status: p.status,
        design: p.design,
        config: p.config,
        preview_svg: p.previewSvg,
        preflight_score: p.preflightScore,
        created_by_user_id: mapUid(p.createdByUserId),
        created_by_name: p.createdByName,
        created_at: p.createdAt,
      }))
    )
  );

  must(
    "proof_logs",
    await supabase.from("proof_logs").upsert(
      SEED_PROOF_LOGS.map((l) => ({
        id: l.id,
        proof_id: l.proofId,
        order_id: l.orderId,
        version: l.version,
        action: l.action,
        actor_id: mapUid(l.actorId),
        actor_name: l.actorName,
        actor_role: l.actorRole,
        comment: l.comment ?? null,
        created_at: l.createdAt,
      }))
    )
  );

  must(
    "order_status_logs",
    await supabase.from("order_status_logs").upsert(
      SEED_STATUS_LOGS.map((s) => ({
        id: s.id,
        order_id: s.orderId,
        from_status: s.fromStatus,
        to_status: s.toStatus,
        actor_id: mapUid(s.actorId),
        actor_name: s.actorName,
        note: s.note ?? null,
        created_at: s.createdAt,
      }))
    )
  );

  must(
    "email_logs",
    await supabase.from("email_logs").upsert(
      SEED_EMAIL_LOGS.map((e) => ({
        id: e.id,
        order_id: e.orderId ?? null,
        recipient_email: e.recipientEmail,
        event_type: e.eventType,
        subject: e.subject,
        body_preview: e.bodyPreview,
        status: e.status,
        created_at: e.createdAt,
      }))
    )
  );

  console.log("Supabase seeding complete!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
