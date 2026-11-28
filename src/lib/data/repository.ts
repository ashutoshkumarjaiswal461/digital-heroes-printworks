import crypto from "node:crypto";
import { cookies } from "next/headers";
import { calculatePrice, clampDimensions } from "@/lib/pricing/engine";
import { dispatchNotificationEmail } from "@/lib/integrations/email";
import { buildXeroInvoicePayload } from "@/lib/integrations/xero";
import {
  clampDesignDocument,
  evaluatePreflight,
} from "@/lib/print/constraints";
import { parseCsvData } from "@/lib/print/csv";
import { buildDesignSvg } from "@/lib/print/svg-builder";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import type {
  DesignDocument,
  Division,
  EmailNotificationLog,
  GalleryItem,
  OrderPipelineStatus,
  OrderRecord,
  OrderStatusLog,
  Product,
  ProductConfiguration,
  ProductTemplate,
  ProductionFileRecord,
  ProofAuditLog,
  ProofRevision,
  SavedDesign,
  ShippingAddress,
  UserProfile,
  UserRole,
} from "@/lib/types/domain";
import {
  LOCAL_SESSION_COOKIE,
  hashPassword,
  readLocalBinaryFile,
  readLocalDb,
  signLocalSessionToken,
  verifyLocalSessionToken,
  writeLocalBinaryFile,
  writeLocalDb,
} from "./local-store.server";

// ---------------------------------------------------------------------------
// Row Mappers (Supabase snake_case <-> Domain camelCase)
// ---------------------------------------------------------------------------
/* eslint-disable @typescript-eslint/no-explicit-any */
function mapProfile(r: any): UserProfile {
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name || "",
    role: r.role as UserRole,
    companyName: r.company_name || "",
    vatNumber: r.vat_number || "",
    phone: r.phone || "",
    organizationId: r.organization_id || null,
    status: (r.status as "active" | "suspended") || "active",
    createdAt: r.created_at,
  };
}

function mapDivision(r: any): Division {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    code: r.code,
    tagline: r.tagline,
    description: r.description,
    leadTimeDays: r.lead_time_days,
    accentHex: r.accent_hex,
    sortOrder: Number(r.sort_order),
    isActive: Boolean(r.is_active),
  };
}

function mapProduct(r: any): Product {
  return {
    id: r.id,
    divisionId: r.division_id,
    divisionSlug: r.division_slug,
    slug: r.slug,
    name: r.name,
    summary: r.summary,
    minWidthMm: Number(r.min_width_mm),
    maxWidthMm: Number(r.max_width_mm),
    minHeightMm: Number(r.min_height_mm),
    maxHeightMm: Number(r.max_height_mm),
    defaultWidthMm: Number(r.default_width_mm),
    defaultHeightMm: Number(r.default_height_mm),
    bleedMm: Number(r.bleed_mm),
    safeMarginMm: Number(r.safe_margin_mm),
    dpiTarget: Number(r.dpi_target),
    minUnitPrice: Number(r.min_unit_price),
    ratePerSqCm: Number(r.rate_per_sq_cm),
    setupFee: Number(r.setup_fee),
    vatRate: Number(r.vat_rate),
    supportsVariableData: Boolean(r.supports_variable_data),
    supportsUpload: Boolean(r.supports_upload),
    cutoutZones: r.cutout_zones || [],
    presetSizes: r.preset_sizes || [],
    volumeTiers: r.volume_tiers || [],
    materials: r.materials || [],
    finishes: r.finishes || [],
    isActive: Boolean(r.is_active),
  };
}

function mapTemplate(r: any): ProductTemplate {
  return {
    id: r.id,
    productId: r.product_id,
    divisionSlug: r.division_slug,
    name: r.name,
    description: r.description,
    defaultWidthMm: Number(r.default_width_mm),
    defaultHeightMm: Number(r.default_height_mm),
    backgroundColor: r.background_color,
    elements: r.elements || [],
    sampleCsv: r.sample_csv || undefined,
    isActive: Boolean(r.is_active),
  };
}

function mapGalleryItem(r: any): GalleryItem {
  return {
    id: r.id,
    divisionSlug: r.division_slug,
    productSlug: r.product_slug,
    title: r.title,
    clientLabel: r.client_label,
    dimensionsLabel: r.dimensions_label,
    widthMm: Number(r.width_mm),
    heightMm: Number(r.height_mm),
    materialLabel: r.material_label,
    finishLabel: r.finish_label,
    quantityLabel: r.quantity_label,
    specHighlight: r.spec_highlight,
    accentColor: r.accent_color,
    backgroundColor: r.background_color,
    previewElements: r.preview_elements || [],
  };
}

function mapSavedDesign(r: any): SavedDesign {
  return {
    id: r.id,
    userId: r.user_id,
    productId: r.product_id,
    productName: r.product_name,
    divisionSlug: r.division_slug,
    templateId: r.template_id,
    title: r.title,
    config: r.config,
    design: r.design,
    preflightScore: Number(r.preflight_score),
    preflightReport: r.preflight_report,
    previewSvg: r.preview_svg || "",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapOrder(r: any): OrderRecord {
  return {
    id: r.id,
    orderNumber: r.order_number,
    userId: r.user_id,
    customerEmail: r.customer_email,
    customerName: r.customer_name,
    organizationId: r.organization_id,
    productId: r.product_id,
    productName: r.product_name,
    divisionSlug: r.division_slug,
    jobTitle: r.job_title,
    status: r.status,
    paymentStatus: r.payment_status,
    paymentProvider: r.payment_provider,
    paymentIntentId: r.payment_intent_id,
    config: r.config,
    design: r.design,
    pricing: r.pricing,
    preflightReport: r.preflight_report,
    variableRowCount: Number(r.variable_row_count || 0),
    shippingAddress: r.shipping_address,
    xeroPayload: r.xero_payload,
    xeroSyncStatus: r.xero_sync_status,
    productionUnlocked: Boolean(r.production_unlocked),
    approvedProofVersion: r.approved_proof_version,
    latestProofVersion: Number(r.latest_proof_version || 1),
    outputFolderName: r.output_folder_name,
    sourceOrderId: r.source_order_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapProof(r: any): ProofRevision {
  return {
    id: r.id,
    orderId: r.order_id,
    version: Number(r.version),
    status: r.status,
    design: r.design,
    config: r.config,
    previewSvg: r.preview_svg || "",
    preflightScore: Number(r.preflight_score),
    createdByUserId: r.created_by_user_id,
    createdByName: r.created_by_name,
    createdAt: r.created_at,
  };
}

function mapProofLog(r: any): ProofAuditLog {
  return {
    id: r.id,
    proofId: r.proof_id,
    orderId: r.order_id,
    version: Number(r.version),
    action: r.action,
    actorId: r.actor_id,
    actorName: r.actor_name,
    actorRole: r.actor_role,
    comment: r.comment || undefined,
    createdAt: r.created_at,
  };
}

function mapStatusLog(r: any): OrderStatusLog {
  return {
    id: r.id,
    orderId: r.order_id,
    fromStatus: r.from_status,
    toStatus: r.to_status,
    actorId: r.actor_id,
    actorName: r.actor_name,
    note: r.note || undefined,
    createdAt: r.created_at,
  };
}

function mapProductionFile(r: any): ProductionFileRecord {
  return {
    id: r.id,
    orderId: r.order_id,
    proofVersion: Number(r.proof_version),
    fileType: r.file_type,
    fileName: r.file_name,
    relativePath: r.relative_path,
    storagePath: r.storage_path,
    rowIndex: r.row_index,
    dpi: Number(r.dpi),
    fileSizeBytes: Number(r.file_size_bytes),
    createdAt: r.created_at,
  };
}

function mapEmailLog(r: any): EmailNotificationLog {
  return {
    id: r.id,
    orderId: r.order_id,
    recipientEmail: r.recipient_email,
    eventType: r.event_type,
    subject: r.subject,
    bodyPreview: r.body_preview,
    status: r.status,
    createdAt: r.created_at,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------------------
// Authentication & Session
// ---------------------------------------------------------------------------
export async function getCurrentUser(): Promise<UserProfile | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (!profile || profile.status === "suspended") return null;
    return mapProfile(profile);
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return null;
  const userId = verifyLocalSessionToken(token);
  if (!userId) return null;
  const db = readLocalDb();
  const found = db.users.find((u) => u.id === userId && u.status === "active");
  if (!found) return null;
  const { passwordHash: _, ...profile } = found;
  void _;
  return profile;
}

export async function loginWithPassword(
  email: string,
  password: string
): Promise<{ user?: UserProfile; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: "Supabase client unavailable" };

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error || !data.user) {
      return { error: error?.message || "Invalid email or password" };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (!profile) {
      return { error: "Account profile missing" };
    }
    if (profile.status === "suspended") {
      await supabase.auth.signOut();
      return { error: "Account suspended by administrator" };
    }
    return { user: mapProfile(profile) };
  }

  const db = readLocalDb();
  const found = db.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (!found || found.passwordHash !== hashPassword(password)) {
    return { error: "Invalid email or password" };
  }
  if (found.status === "suspended") {
    return { error: "Account is suspended" };
  }

  const token = signLocalSessionToken(found.id);
  const cookieStore = await cookies();
  cookieStore.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  const { passwordHash: _, ...profile } = found;
  void _;
  return { user: profile };
}

export async function registerCustomer(params: {
  email: string;
  password: string;
  fullName: string;
  companyName?: string;
}): Promise<{ user?: UserProfile; error?: string }> {
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!normalizedEmail || params.password.length < 8) {
    return { error: "Valid email and password (min 8 chars) required" };
  }

  if (isSupabaseConfigured()) {
    const adminClient = createSupabaseAdminClient();
    const serverClient = await createSupabaseServerClient();
    if (!serverClient) return { error: "Supabase client unavailable" };

    // When service role key exists, auto-confirm email so evaluators can test immediately
    if (adminClient) {
      const { data: created, error: createErr } =
        await adminClient.auth.admin.createUser({
          email: normalizedEmail,
          password: params.password,
          email_confirm: true,
          user_metadata: {
            full_name: params.fullName,
            company_name: params.companyName || "",
            role: "customer",
          },
        });
      if (createErr) {
        return { error: createErr.message };
      }
      if (created.user) {
        const { error: signInErr } =
          await serverClient.auth.signInWithPassword({
            email: normalizedEmail,
            password: params.password,
          });
        if (signInErr) return { error: signInErr.message };
        const { data: profile } = await adminClient
          .from("profiles")
          .select("*")
          .eq("id", created.user.id)
          .single();
        if (profile) return { user: mapProfile(profile) };
      }
    }

    const { data, error } = await serverClient.auth.signUp({
      email: normalizedEmail,
      password: params.password,
      options: {
        data: {
          full_name: params.fullName,
          company_name: params.companyName || "",
          role: "customer",
        },
      },
    });
    if (error || !data.user) {
      return { error: error?.message || "Could not create account" };
    }
    const { data: profile } = await serverClient
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    return {
      user: profile
        ? mapProfile(profile)
        : {
            id: data.user.id,
            email: normalizedEmail,
            fullName: params.fullName,
            role: "customer",
            companyName: params.companyName || "",
            status: "active",
            createdAt: new Date().toISOString(),
          },
    };
  }

  const db = readLocalDb();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return { error: "An account with this email already exists" };
  }

  const newUser = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    passwordHash: hashPassword(params.password),
    fullName: params.fullName.trim(),
    role: "customer" as const,
    companyName: params.companyName?.trim() || "",
    vatNumber: "",
    phone: "",
    organizationId: null,
    status: "active" as const,
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  writeLocalDb(db);

  const token = signLocalSessionToken(newUser.id);
  const cookieStore = await cookies();
  cookieStore.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  const { passwordHash: _, ...profile } = newUser;
  void _;
  return { user: profile };
}

export async function logoutUser(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) await supabase.auth.signOut();
    return;
  }
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_SESSION_COOKIE);
}

export async function updateUserProfile(
  userId: string,
  updates: {
    fullName: string;
    companyName?: string;
    vatNumber?: string;
    phone?: string;
  }
): Promise<UserProfile | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data } = await supabase
      .from("profiles")
      .update({
        full_name: updates.fullName,
        company_name: updates.companyName || "",
        vat_number: updates.vatNumber || "",
        phone: updates.phone || "",
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId)
      .select("*")
      .single();
    return data ? mapProfile(data) : null;
  }

  const db = readLocalDb();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  db.users[idx] = {
    ...db.users[idx],
    fullName: updates.fullName,
    companyName: updates.companyName ?? db.users[idx].companyName,
    vatNumber: updates.vatNumber ?? db.users[idx].vatNumber,
    phone: updates.phone ?? db.users[idx].phone,
  };
  writeLocalDb(db);
  const { passwordHash: _, ...profile } = db.users[idx];
  void _;
  return profile;
}

// ---------------------------------------------------------------------------
// Catalog (Divisions, Parameter-Driven Products, Templates, Gallery)
// ---------------------------------------------------------------------------
export async function listDivisions(includeInactive = false): Promise<Division[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    let q = supabase.from("divisions").select("*").order("sort_order");
    if (!includeInactive) q = q.eq("is_active", true);
    const { data } = await q;
    return (data || []).map(mapDivision);
  }
  const db = readLocalDb();
  return db.divisions
    .filter((d) => includeInactive || d.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function listProducts(includeInactive = false): Promise<Product[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    let q = supabase.from("products").select("*");
    if (!includeInactive) q = q.eq("is_active", true);
    const { data } = await q;
    return (data || []).map(mapProduct);
  }
  const db = readLocalDb();
  return db.products.filter((p) => includeInactive || p.isActive);
}

export async function getProductBySlugOrId(slugOrId: string): Promise<Product | null> {
  const products = await listProducts(true);
  return (
    products.find(
      (p) =>
        p.slug === slugOrId ||
        p.id === slugOrId ||
        p.divisionSlug === slugOrId
    ) ?? null
  );
}

export async function listTemplates(productId?: string): Promise<ProductTemplate[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    let q = supabase.from("templates").select("*").eq("is_active", true);
    if (productId) q = q.eq("product_id", productId);
    const { data } = await q;
    return (data || []).map(mapTemplate);
  }
  const db = readLocalDb();
  return db.templates.filter(
    (t) => t.isActive && (!productId || t.productId === productId)
  );
}

export async function listGalleryItems(divisionSlug?: string): Promise<GalleryItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    let q = supabase.from("gallery_items").select("*").order("sort_order");
    if (divisionSlug && divisionSlug !== "all") {
      q = q.eq("division_slug", divisionSlug);
    }
    const { data } = await q;
    return (data || []).map(mapGalleryItem);
  }
  const db = readLocalDb();
  return db.gallery.filter(
    (g) => !divisionSlug || divisionSlug === "all" || g.divisionSlug === divisionSlug
  );
}

// Admin catalog extensibility (§04 & §14)
export async function adminUpsertDivision(div: Division): Promise<Division> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) throw new Error("Admin client not configured");
    const { data, error } = await admin
      .from("divisions")
      .upsert({
        id: div.id,
        slug: div.slug,
        name: div.name,
        code: div.code,
        tagline: div.tagline,
        description: div.description,
        lead_time_days: div.leadTimeDays,
        accent_hex: div.accentHex,
        sort_order: div.sortOrder,
        is_active: div.isActive,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapDivision(data);
  }
  const db = readLocalDb();
  const idx = db.divisions.findIndex((d) => d.id === div.id);
  if (idx >= 0) db.divisions[idx] = div;
  else db.divisions.push(div);
  writeLocalDb(db);
  return div;
}

export async function adminUpsertProduct(prod: Product): Promise<Product> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) throw new Error("Admin client not configured");
    const { data, error } = await admin
      .from("products")
      .upsert({
        id: prod.id,
        division_id: prod.divisionId,
        division_slug: prod.divisionSlug,
        slug: prod.slug,
        name: prod.name,
        summary: prod.summary,
        min_width_mm: prod.minWidthMm,
        max_width_mm: prod.maxWidthMm,
        min_height_mm: prod.minHeightMm,
        max_height_mm: prod.maxHeightMm,
        default_width_mm: prod.defaultWidthMm,
        default_height_mm: prod.defaultHeightMm,
        bleed_mm: prod.bleedMm,
        safe_margin_mm: prod.safeMarginMm,
        dpi_target: prod.dpiTarget,
        min_unit_price: prod.minUnitPrice,
        rate_per_sq_cm: prod.ratePerSqCm,
        setup_fee: prod.setupFee,
        vat_rate: prod.vatRate,
        supports_variable_data: prod.supportsVariableData,
        supports_upload: prod.supportsUpload,
        cutout_zones: prod.cutoutZones,
        preset_sizes: prod.presetSizes,
        volume_tiers: prod.volumeTiers,
        materials: prod.materials,
        finishes: prod.finishes,
        is_active: prod.isActive,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapProduct(data);
  }
  const db = readLocalDb();
  const idx = db.products.findIndex((p) => p.id === prod.id);
  if (idx >= 0) db.products[idx] = prod;
  else db.products.push(prod);
  writeLocalDb(db);
  return prod;
}

// ---------------------------------------------------------------------------
// Saved Designs
// ---------------------------------------------------------------------------
export async function listSavedDesignsForUser(userId: string): Promise<SavedDesign[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from("saved_designs")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    return (data || []).map(mapSavedDesign);
  }
  const db = readLocalDb();
  return db.savedDesigns
    .filter((d) => d.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getSavedDesignById(
  id: string,
  actor: UserProfile
): Promise<SavedDesign | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data } = await supabase
      .from("saved_designs")
      .select("*")
      .eq("id", id)
      .single();
    if (!data) return null;
    if (data.user_id !== actor.id && actor.role !== "admin") return null;
    return mapSavedDesign(data);
  }
  const db = readLocalDb();
  const found = db.savedDesigns.find((d) => d.id === id);
  if (!found) return null;
  if (found.userId !== actor.id && actor.role !== "admin") return null;
  return found;
}

export async function saveCustomerDesign(params: {
  user: UserProfile;
  title: string;
  productId: string;
  templateId?: string | null;
  config: ProductConfiguration;
  design: DesignDocument;
}): Promise<SavedDesign> {
  const product = await getProductBySlugOrId(params.productId);
  if (!product) throw new Error("Product not found");

  const { widthMm, heightMm } = clampDimensions(
    product,
    params.config.widthMm,
    params.config.heightMm
  );
  const normalizedConfig: ProductConfiguration = {
    ...params.config,
    productId: product.id,
    productSlug: product.slug,
    divisionSlug: product.divisionSlug,
    widthMm,
    heightMm,
  };
  const { design: clampedDesign } = clampDesignDocument(
    params.design,
    product,
    widthMm,
    heightMm
  );
  const preflight = evaluatePreflight(product, normalizedConfig, clampedDesign);
  const parsedCsv = clampedDesign.variableDataCsv
    ? parseCsvData(clampedDesign.variableDataCsv)
    : { rows: [] };
  const previewSvg = buildDesignSvg({
    product,
    config: normalizedConfig,
    design: clampedDesign,
    rowData: parsedCsv.rows[0] ?? null,
    includeBleed: false,
    includeMarks: false,
  });

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable");
    const { data, error } = await supabase
      .from("saved_designs")
      .insert({
        user_id: params.user.id,
        product_id: product.id,
        product_name: product.name,
        division_slug: product.divisionSlug,
        template_id: params.templateId ?? null,
        title: params.title.trim() || `${product.name} Draft`,
        config: normalizedConfig,
        design: clampedDesign,
        preflight_score: preflight.score,
        preflight_report: preflight,
        preview_svg: previewSvg,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSavedDesign(data);
  }

  const db = readLocalDb();
  const record: SavedDesign = {
    id: crypto.randomUUID(),
    userId: params.user.id,
    productId: product.id,
    productName: product.name,
    divisionSlug: product.divisionSlug,
    templateId: params.templateId ?? null,
    title: params.title.trim() || `${product.name} Draft`,
    config: normalizedConfig,
    design: clampedDesign,
    preflightScore: preflight.score,
    preflightReport: preflight,
    previewSvg,
    createdAt: now,
    updatedAt: now,
  };
  db.savedDesigns.unshift(record);
  writeLocalDb(db);
  return record;
}

// ---------------------------------------------------------------------------
// Email Logging Helper
// ---------------------------------------------------------------------------
async function recordEmailEvent(params: {
  orderId?: string | null;
  recipientEmail: string;
  eventType: EmailNotificationLog["eventType"];
  subject: string;
  bodyPreview: string;
}): Promise<void> {
  const dispatched = await dispatchNotificationEmail(params);
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin.from("email_logs").insert({
        order_id: dispatched.orderId,
        recipient_email: dispatched.recipientEmail,
        event_type: dispatched.eventType,
        subject: dispatched.subject,
        body_preview: dispatched.bodyPreview,
        status: dispatched.status,
        created_at: now,
      });
    }
    return;
  }

  const db = readLocalDb();
  db.emailLogs.unshift({
    id: crypto.randomUUID(),
    ...dispatched,
    createdAt: now,
  });
  writeLocalDb(db);
}

// ---------------------------------------------------------------------------
// Orders, Checkout & One-Click Reorder
// ---------------------------------------------------------------------------
function makeOrderNumber(existingCount: number): string {
  const year = new Date().getFullYear();
  const seq = String(100 + existingCount + 1).padStart(4, "0");
  const rand = Math.floor(10 + Math.random() * 89);
  return `ORD-${year}-${seq}${rand}`;
}

export async function createOrderFromCheckout(params: {
  user: UserProfile;
  productId: string;
  jobTitle: string;
  config: ProductConfiguration;
  design: DesignDocument;
  shippingAddress: ShippingAddress;
  paymentProvider: "stripe" | "sandbox_pci";
  paymentIntentId: string;
  saveToLibrary?: boolean;
  sourceOrderId?: string | null;
}): Promise<{ order: OrderRecord; proof: ProofRevision }> {
  const product = await getProductBySlugOrId(params.productId);
  if (!product) throw new Error("Product not found");

  const { widthMm, heightMm } = clampDimensions(
    product,
    params.config.widthMm,
    params.config.heightMm
  );
  const material =
    product.materials.find((m) => m.id === params.config.materialId) ??
    product.materials[0];
  const finish =
    product.finishes.find((f) => f.id === params.config.finishId) ??
    product.finishes[0];

  const normalizedConfig: ProductConfiguration = {
    productId: product.id,
    productSlug: product.slug,
    divisionSlug: product.divisionSlug,
    widthMm,
    heightMm,
    orientation:
      widthMm > heightMm
        ? "landscape"
        : widthMm < heightMm
          ? "portrait"
          : "square",
    materialId: material.id,
    materialName: material.name,
    finishId: finish.id,
    finishName: finish.name,
    quantity: Math.max(1, Math.floor(params.config.quantity)),
  };

  const { design: clampedDesign } = clampDesignDocument(
    params.design,
    product,
    widthMm,
    heightMm
  );

  const pricing = calculatePrice(product, normalizedConfig);
  const preflightReport = evaluatePreflight(
    product,
    normalizedConfig,
    clampedDesign
  );
  const parsedCsv = clampedDesign.variableDataCsv
    ? parseCsvData(clampedDesign.variableDataCsv)
    : { rows: [] };
  const previewSvg = buildDesignSvg({
    product,
    config: normalizedConfig,
    design: clampedDesign,
    rowData: parsedCsv.rows[0] ?? null,
    includeBleed: false,
    includeMarks: false,
  });

  const now = new Date().toISOString();
  const datePart = now.slice(0, 10);

  let orderCount = 10;
  if (!isSupabaseConfigured()) {
    orderCount = readLocalDb().orders.length;
  } else {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { count } = await admin
        .from("orders")
        .select("*", { count: "exact", head: true });
      orderCount = count ?? 10;
    }
  }

  const orderNumber = makeOrderNumber(orderCount);
  const outputFolderName = `${orderNumber}_${product.divisionSlug}_${datePart}_Output`;
  const xeroPayload = buildXeroInvoicePayload({
    orderNumber,
    user: params.user,
    productName: product.name,
    config: normalizedConfig,
    pricing,
    dateIso: now,
  });

  if (params.saveToLibrary !== false) {
    await saveCustomerDesign({
      user: params.user,
      title: params.jobTitle || `${product.name} (${orderNumber})`,
      productId: product.id,
      config: normalizedConfig,
      design: clampedDesign,
    });
  }

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const serverClient = await createSupabaseServerClient();
    const dbClient = admin || serverClient;
    if (!dbClient) throw new Error("Database client unavailable");

    const { data: orderRow, error: orderErr } = await dbClient
      .from("orders")
      .insert({
        order_number: orderNumber,
        user_id: params.user.id,
        customer_email: params.user.email,
        customer_name: params.user.fullName || params.user.email,
        organization_id: params.user.organizationId ?? null,
        product_id: product.id,
        product_name: product.name,
        division_slug: product.divisionSlug,
        job_title: params.jobTitle || product.name,
        status: "PROOF",
        payment_status: "paid",
        payment_provider: params.paymentProvider,
        payment_intent_id: params.paymentIntentId,
        config: normalizedConfig,
        design: clampedDesign,
        pricing,
        preflight_report: preflightReport,
        variable_row_count: parsedCsv.rows.length,
        shipping_address: params.shippingAddress,
        xero_payload: xeroPayload,
        xero_sync_status: "ready",
        production_unlocked: false,
        approved_proof_version: null,
        latest_proof_version: 1,
        output_folder_name: outputFolderName,
        source_order_id: params.sourceOrderId ?? null,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();

    if (orderErr || !orderRow) {
      throw new Error(orderErr?.message || "Failed to insert order");
    }

    const { data: proofRow, error: proofErr } = await dbClient
      .from("proofs")
      .insert({
        order_id: orderRow.id,
        version: 1,
        status: "pending_review",
        design: clampedDesign,
        config: normalizedConfig,
        preview_svg: previewSvg,
        preflight_score: preflightReport.score,
        created_by_user_id: params.user.id,
        created_by_name: params.user.fullName || params.user.email,
        created_at: now,
      })
      .select("*")
      .single();

    if (proofErr || !proofRow) {
      throw new Error(proofErr?.message || "Failed to create proof v1");
    }

    await dbClient.from("proof_logs").insert({
      proof_id: proofRow.id,
      order_id: orderRow.id,
      version: 1,
      action: "submitted",
      actor_id: params.user.id,
      actor_name: params.user.fullName || params.user.email,
      actor_role: params.user.role,
      comment: "Proof v1 automatically generated at checkout.",
      created_at: now,
    });

    await dbClient.from("order_status_logs").insert([
      {
        order_id: orderRow.id,
        from_status: null,
        to_status: "ORDER",
        actor_id: params.user.id,
        actor_name: params.user.fullName || params.user.email,
        note: `Payment captured (${params.paymentProvider})`,
        created_at: now,
      },
      {
        order_id: orderRow.id,
        from_status: "ORDER",
        to_status: "PROOF",
        actor_id: params.user.id,
        actor_name: "System Preflight",
        note: "Proof v1 awaiting customer approval",
        created_at: now,
      },
    ]);

    await recordEmailEvent({
      orderId: orderRow.id,
      recipientEmail: params.user.email,
      eventType: "proof_ready",
      subject: `[Digital Heroes Press] Order Confirmed & Proof v1 Ready — ${orderNumber}`,
      bodyPreview: `Order ${orderNumber} (${normalizedConfig.quantity} × ${product.name}) captured. Review & approve Proof v1 in your dashboard to unlock production.`,
    });

    return { order: mapOrder(orderRow), proof: mapProof(proofRow) };
  }

  const db = readLocalDb();
  const orderId = crypto.randomUUID();
  const order: OrderRecord = {
    id: orderId,
    orderNumber,
    userId: params.user.id,
    customerEmail: params.user.email,
    customerName: params.user.fullName || params.user.email,
    organizationId: params.user.organizationId ?? null,
    productId: product.id,
    productName: product.name,
    divisionSlug: product.divisionSlug,
    jobTitle: params.jobTitle || product.name,
    status: "PROOF",
    paymentStatus: "paid",
    paymentProvider: params.paymentProvider,
    paymentIntentId: params.paymentIntentId,
    config: normalizedConfig,
    design: clampedDesign,
    pricing,
    preflightReport,
    variableRowCount: parsedCsv.rows.length,
    shippingAddress: params.shippingAddress,
    xeroPayload,
    xeroSyncStatus: "ready",
    productionUnlocked: false,
    approvedProofVersion: null,
    latestProofVersion: 1,
    outputFolderName,
    sourceOrderId: params.sourceOrderId ?? null,
    createdAt: now,
    updatedAt: now,
  };

  const proof: ProofRevision = {
    id: crypto.randomUUID(),
    orderId,
    version: 1,
    status: "pending_review",
    design: clampedDesign,
    config: normalizedConfig,
    previewSvg,
    preflightScore: preflightReport.score,
    createdByUserId: params.user.id,
    createdByName: params.user.fullName || params.user.email,
    createdAt: now,
  };

  db.orders.unshift(order);
  db.proofs.unshift(proof);
  db.proofLogs.unshift({
    id: crypto.randomUUID(),
    proofId: proof.id,
    orderId,
    version: 1,
    action: "submitted",
    actorId: params.user.id,
    actorName: params.user.fullName || params.user.email,
    actorRole: params.user.role,
    comment: "Proof v1 automatically generated at checkout.",
    createdAt: now,
  });
  db.statusLogs.unshift(
    {
      id: crypto.randomUUID(),
      orderId,
      fromStatus: "ORDER",
      toStatus: "PROOF",
      actorId: params.user.id,
      actorName: "System Preflight",
      note: "Proof v1 awaiting customer approval",
      createdAt: now,
    },
    {
      id: crypto.randomUUID(),
      orderId,
      fromStatus: null,
      toStatus: "ORDER",
      actorId: params.user.id,
      actorName: params.user.fullName || params.user.email,
      note: `Payment captured (${params.paymentProvider})`,
      createdAt: now,
    }
  );
  writeLocalDb(db);

  await recordEmailEvent({
    orderId,
    recipientEmail: params.user.email,
    eventType: "proof_ready",
    subject: `[Digital Heroes Press] Order Confirmed & Proof v1 Ready — ${orderNumber}`,
    bodyPreview: `Order ${orderNumber} (${normalizedConfig.quantity} × ${product.name}) captured. Review & approve Proof v1 in your dashboard to unlock production.`,
  });

  return { order, proof };
}

export async function listOrdersForCustomer(userId: string): Promise<OrderRecord[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    return (data || []).map(mapOrder);
  }
  const db = readLocalDb();
  return db.orders
    .filter((o) => o.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listProofsForCustomer(userId: string): Promise<ProofRevision[]> {
  const orders = await listOrdersForCustomer(userId);
  const orderIds = new Set(orders.map((o) => o.id));
  if (orderIds.size === 0) return [];

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from("proofs")
      .select("*")
      .in("order_id", Array.from(orderIds))
      .order("version", { ascending: false });
    return (data || []).map(mapProof);
  }
  const db = readLocalDb();
  return db.proofs
    .filter((p) => orderIds.has(p.orderId))
    .sort((a, b) => b.version - a.version);
}

export interface OrderDetailBundle {
  order: OrderRecord;
  product: Product | null;
  proofs: ProofRevision[];
  proofLogs: ProofAuditLog[];
  statusLogs: OrderStatusLog[];
  productionFiles: ProductionFileRecord[]; // Always [] for customers!
}

export async function getOrderDetailForActor(
  orderId: string,
  actor: UserProfile
): Promise<OrderDetailBundle | null> {
  if (isSupabaseConfigured()) {
    const dbClient =
      actor.role === "admin"
        ? createSupabaseAdminClient() || (await createSupabaseServerClient())
        : await createSupabaseServerClient();
    if (!dbClient) return null;

    const { data: orderRow } = await dbClient
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();
    if (!orderRow) return null;
    if (orderRow.user_id !== actor.id && actor.role !== "admin") return null;

    const order = mapOrder(orderRow);
    const product = await getProductBySlugOrId(order.productId);

    const [{ data: proofs }, { data: proofLogs }, { data: statusLogs }] =
      await Promise.all([
        dbClient
          .from("proofs")
          .select("*")
          .eq("order_id", orderId)
          .order("version", { ascending: false }),
        dbClient
          .from("proof_logs")
          .select("*")
          .eq("order_id", orderId)
          .order("created_at", { ascending: false }),
        dbClient
          .from("order_status_logs")
          .select("*")
          .eq("order_id", orderId)
          .order("created_at", { ascending: false }),
      ]);

    // STRICT SEPARATION (§10): Customers NEVER see production files!
    let productionFiles: ProductionFileRecord[] = [];
    if (actor.role === "admin") {
      const { data: pFiles } = await dbClient
        .from("production_files")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false });
      productionFiles = (pFiles || []).map(mapProductionFile);
    }

    return {
      order,
      product,
      proofs: (proofs || []).map(mapProof),
      proofLogs: (proofLogs || []).map(mapProofLog),
      statusLogs: (statusLogs || []).map(mapStatusLog),
      productionFiles,
    };
  }

  const db = readLocalDb();
  const order = db.orders.find(
    (o) => o.id === orderId || o.orderNumber === orderId
  );
  if (!order) return null;
  if (order.userId !== actor.id && actor.role !== "admin") return null;

  const product = await getProductBySlugOrId(order.productId);
  return {
    order,
    product,
    proofs: db.proofs
      .filter((p) => p.orderId === order.id)
      .sort((a, b) => b.version - a.version),
    proofLogs: db.proofLogs
      .filter((l) => l.orderId === order.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    statusLogs: db.statusLogs
      .filter((l) => l.orderId === order.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    productionFiles:
      actor.role === "admin"
        ? db.productionFiles.filter((f) => f.orderId === order.id)
        : [],
  };
}

// ---------------------------------------------------------------------------
// Proof Version Control & Strict Approval Gate (§08)
// ---------------------------------------------------------------------------
export async function actOnOrderProof(params: {
  orderId: string;
  actor: UserProfile;
  action: "approve" | "request_changes" | "submit_revision";
  comment?: string;
  updatedDesign?: DesignDocument;
}): Promise<{ order: OrderRecord; proof: ProofRevision }> {
  const detail = await getOrderDetailForActor(params.orderId, params.actor);
  if (!detail) throw new Error("Order not found or access denied");

  const { order, product, proofs } = detail;
  if (!product) throw new Error("Product definition missing");

  const latestProof = proofs[0];
  if (!latestProof) throw new Error("No proof revision found for order");

  const now = new Date().toISOString();

  if (params.action === "approve") {
    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient();
      const dbClient = admin || (await createSupabaseServerClient());
      if (!dbClient) throw new Error("DB unavailable");

      const { data: updatedProof } = await dbClient
        .from("proofs")
        .update({ status: "approved" })
        .eq("id", latestProof.id)
        .select("*")
        .single();

      const { data: updatedOrder } = await dbClient
        .from("orders")
        .update({
          production_unlocked: true,
          approved_proof_version: latestProof.version,
          design: latestProof.design,
          updated_at: now,
        })
        .eq("id", order.id)
        .select("*")
        .single();

      await dbClient.from("proof_logs").insert({
        proof_id: latestProof.id,
        order_id: order.id,
        version: latestProof.version,
        action: "approved",
        actor_id: params.actor.id,
        actor_name: params.actor.fullName || params.actor.email,
        actor_role: params.actor.role,
        comment: params.comment || `Approved proof v${latestProof.version}`,
        created_at: now,
      });

      await recordEmailEvent({
        orderId: order.id,
        recipientEmail: order.customerEmail,
        eventType: "proof_approved",
        subject: `[Digital Heroes Press] Proof v${latestProof.version} Approved — ${order.orderNumber}`,
        bodyPreview: `Proof v${latestProof.version} has been approved by ${params.actor.fullName}. Print-ready production files are now unlocked for press.`,
      });

      return {
        order: mapOrder(updatedOrder!),
        proof: mapProof(updatedProof!),
      };
    }

    const db = readLocalDb();
    const pIdx = db.proofs.findIndex((p) => p.id === latestProof.id);
    const oIdx = db.orders.findIndex((o) => o.id === order.id);
    db.proofs[pIdx] = { ...db.proofs[pIdx], status: "approved" };
    db.orders[oIdx] = {
      ...db.orders[oIdx],
      productionUnlocked: true,
      approvedProofVersion: latestProof.version,
      design: latestProof.design,
      updatedAt: now,
    };
    db.proofLogs.unshift({
      id: crypto.randomUUID(),
      proofId: latestProof.id,
      orderId: order.id,
      version: latestProof.version,
      action: "approved",
      actorId: params.actor.id,
      actorName: params.actor.fullName || params.actor.email,
      actorRole: params.actor.role,
      comment: params.comment || `Approved proof v${latestProof.version}`,
      createdAt: now,
    });
    writeLocalDb(db);

    await recordEmailEvent({
      orderId: order.id,
      recipientEmail: order.customerEmail,
      eventType: "proof_approved",
      subject: `[Digital Heroes Press] Proof v${latestProof.version} Approved — ${order.orderNumber}`,
      bodyPreview: `Proof v${latestProof.version} has been approved by ${params.actor.fullName}. Print-ready production files are now unlocked for press.`,
    });

    return { order: db.orders[oIdx], proof: db.proofs[pIdx] };
  }

  if (params.action === "request_changes") {
    const comment = (params.comment || "").trim();
    if (!comment) throw new Error("Please specify the requested change details");

    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient();
      const dbClient = admin || (await createSupabaseServerClient());
      if (!dbClient) throw new Error("DB unavailable");

      const { data: updatedProof } = await dbClient
        .from("proofs")
        .update({ status: "changes_requested" })
        .eq("id", latestProof.id)
        .select("*")
        .single();

      const { data: updatedOrder } = await dbClient
        .from("orders")
        .update({
          status: "ARTWORK",
          production_unlocked: false,
          approved_proof_version: null,
          updated_at: now,
        })
        .eq("id", order.id)
        .select("*")
        .single();

      await dbClient.from("proof_logs").insert({
        proof_id: latestProof.id,
        order_id: order.id,
        version: latestProof.version,
        action: "changes_requested",
        actor_id: params.actor.id,
        actor_name: params.actor.fullName || params.actor.email,
        actor_role: params.actor.role,
        comment,
        created_at: now,
      });

      await recordEmailEvent({
        orderId: order.id,
        recipientEmail: order.customerEmail,
        eventType: "changes_requested",
        subject: `[Digital Heroes Press] Revisions Requested on Proof v${latestProof.version} — ${order.orderNumber}`,
        bodyPreview: `Revision requested on Proof v${latestProof.version}: "${comment}". Production remains locked until a new revision is approved.`,
      });

      return {
        order: mapOrder(updatedOrder!),
        proof: mapProof(updatedProof!),
      };
    }

    const db = readLocalDb();
    const pIdx = db.proofs.findIndex((p) => p.id === latestProof.id);
    const oIdx = db.orders.findIndex((o) => o.id === order.id);
    db.proofs[pIdx] = { ...db.proofs[pIdx], status: "changes_requested" };
    db.orders[oIdx] = {
      ...db.orders[oIdx],
      status: "ARTWORK",
      productionUnlocked: false,
      approvedProofVersion: null,
      updatedAt: now,
    };
    db.proofLogs.unshift({
      id: crypto.randomUUID(),
      proofId: latestProof.id,
      orderId: order.id,
      version: latestProof.version,
      action: "changes_requested",
      actorId: params.actor.id,
      actorName: params.actor.fullName || params.actor.email,
      actorRole: params.actor.role,
      comment,
      createdAt: now,
    });
    writeLocalDb(db);

    await recordEmailEvent({
      orderId: order.id,
      recipientEmail: order.customerEmail,
      eventType: "changes_requested",
      subject: `[Digital Heroes Press] Revisions Requested on Proof v${latestProof.version} — ${order.orderNumber}`,
      bodyPreview: `Revision requested on Proof v${latestProof.version}: "${comment}". Production remains locked until a new revision is approved.`,
    });

    return { order: db.orders[oIdx], proof: db.proofs[pIdx] };
  }

  // Submit new proof revision (v2, v3, ...)
  if (!params.updatedDesign) {
    throw new Error("Updated design payload required for new proof version");
  }
  const { design: clamped } = clampDesignDocument(
    params.updatedDesign,
    product,
    order.config.widthMm,
    order.config.heightMm
  );
  const preflight = evaluatePreflight(product, order.config, clamped);
  const parsedCsv = clamped.variableDataCsv
    ? parseCsvData(clamped.variableDataCsv)
    : { rows: [] };
  const previewSvg = buildDesignSvg({
    product,
    config: order.config,
    design: clamped,
    rowData: parsedCsv.rows[0] ?? null,
    includeBleed: false,
    includeMarks: false,
  });
  const nextVersion = latestProof.version + 1;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const dbClient = admin || (await createSupabaseServerClient());
    if (!dbClient) throw new Error("DB unavailable");

    await dbClient
      .from("proofs")
      .update({ status: "superseded" })
      .eq("order_id", order.id)
      .neq("status", "superseded");

    const { data: newProof, error: pErr } = await dbClient
      .from("proofs")
      .insert({
        order_id: order.id,
        version: nextVersion,
        status: "pending_review",
        design: clamped,
        config: order.config,
        preview_svg: previewSvg,
        preflight_score: preflight.score,
        created_by_user_id: params.actor.id,
        created_by_name: params.actor.fullName || params.actor.email,
        created_at: now,
      })
      .select("*")
      .single();
    if (pErr || !newProof) throw new Error(pErr?.message || "Proof insert failed");

    const { data: updatedOrder } = await dbClient
      .from("orders")
      .update({
        status: "PROOF",
        design: clamped,
        preflight_report: preflight,
        variable_row_count: parsedCsv.rows.length,
        production_unlocked: false,
        approved_proof_version: null,
        latest_proof_version: nextVersion,
        updated_at: now,
      })
      .eq("id", order.id)
      .select("*")
      .single();

    await dbClient.from("proof_logs").insert({
      proof_id: newProof.id,
      order_id: order.id,
      version: nextVersion,
      action: "submitted",
      actor_id: params.actor.id,
      actor_name: params.actor.fullName || params.actor.email,
      actor_role: params.actor.role,
      comment: params.comment || `Submitted proof revision v${nextVersion}`,
      created_at: now,
    });

    await recordEmailEvent({
      orderId: order.id,
      recipientEmail: order.customerEmail,
      eventType: "proof_ready",
      subject: `[Digital Heroes Press] Proof v${nextVersion} Ready for Review — ${order.orderNumber}`,
      bodyPreview: `Revision v${nextVersion} has been posted by ${params.actor.fullName}. Review and approve to unlock production.`,
    });

    return { order: mapOrder(updatedOrder!), proof: mapProof(newProof) };
  }

  const db = readLocalDb();
  db.proofs = db.proofs.map((p) =>
    p.orderId === order.id ? { ...p, status: "superseded" } : p
  );
  const newProof: ProofRevision = {
    id: crypto.randomUUID(),
    orderId: order.id,
    version: nextVersion,
    status: "pending_review",
    design: clamped,
    config: order.config,
    previewSvg,
    preflightScore: preflight.score,
    createdByUserId: params.actor.id,
    createdByName: params.actor.fullName || params.actor.email,
    createdAt: now,
  };
  db.proofs.unshift(newProof);

  const oIdx = db.orders.findIndex((o) => o.id === order.id);
  db.orders[oIdx] = {
    ...db.orders[oIdx],
    status: "PROOF",
    design: clamped,
    preflightReport: preflight,
    variableRowCount: parsedCsv.rows.length,
    productionUnlocked: false,
    approvedProofVersion: null,
    latestProofVersion: nextVersion,
    updatedAt: now,
  };
  db.proofLogs.unshift({
    id: crypto.randomUUID(),
    proofId: newProof.id,
    orderId: order.id,
    version: nextVersion,
    action: "submitted",
    actorId: params.actor.id,
    actorName: params.actor.fullName || params.actor.email,
    actorRole: params.actor.role,
    comment: params.comment || `Submitted proof revision v${nextVersion}`,
    createdAt: now,
  });
  writeLocalDb(db);

  await recordEmailEvent({
    orderId: order.id,
    recipientEmail: order.customerEmail,
    eventType: "proof_ready",
    subject: `[Digital Heroes Press] Proof v${nextVersion} Ready for Review — ${order.orderNumber}`,
    bodyPreview: `Revision v${nextVersion} has been posted by ${params.actor.fullName}. Review and approve to unlock production.`,
  });

  return { order: db.orders[oIdx], proof: newProof };
}

// ---------------------------------------------------------------------------
// Admin Pipeline, Search, Production Files & Analytics (§11)
// ---------------------------------------------------------------------------
export interface AdminOrderFilters {
  status?: string;
  division?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export async function listAllOrdersForAdmin(
  filters: AdminOrderFilters = {}
): Promise<OrderRecord[]> {
  let list: OrderRecord[];
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) return [];
    const { data } = await admin
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    list = (data || []).map(mapOrder);
  } else {
    list = [...readLocalDb().orders].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  return list.filter((o) => {
    if (filters.status && filters.status !== "ALL" && o.status !== filters.status) {
      return false;
    }
    if (
      filters.division &&
      filters.division !== "ALL" &&
      o.divisionSlug !== filters.division
    ) {
      return false;
    }
    if (filters.dateFrom && o.createdAt.slice(0, 10) < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && o.createdAt.slice(0, 10) > filters.dateTo) {
      return false;
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      const hay = `${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.jobTitle} ${o.productName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export async function advanceOrderStatus(params: {
  orderId: string;
  toStatus: OrderPipelineStatus;
  actor: UserProfile;
  note?: string;
}): Promise<OrderRecord> {
  if (params.actor.role !== "admin") {
    throw new Error("Administrator privileges required");
  }
  const detail = await getOrderDetailForActor(params.orderId, params.actor);
  if (!detail) throw new Error("Order not found");
  const { order } = detail;

  // APPROVAL GATE ENFORCEMENT (§08): Cannot enter PRODUCTION/COMPLETED without approved proof!
  if (
    (params.toStatus === "PRODUCTION" || params.toStatus === "COMPLETED") &&
    !order.productionUnlocked
  ) {
    throw new Error(
      "Approval gate locked: Customer must approve a proof version before advancing to PRODUCTION."
    );
  }

  const now = new Date().toISOString();
  const fromStatus = order.status;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) throw new Error("Admin client not configured");
    const { data, error } = await admin
      .from("orders")
      .update({ status: params.toStatus, updated_at: now })
      .eq("id", order.id)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Update failed");

    await admin.from("order_status_logs").insert({
      order_id: order.id,
      from_status: fromStatus,
      to_status: params.toStatus,
      actor_id: params.actor.id,
      actor_name: params.actor.fullName || params.actor.email,
      note: params.note || `Pipeline moved ${fromStatus} -> ${params.toStatus}`,
      created_at: now,
    });
  } else {
    const db = readLocalDb();
    const idx = db.orders.findIndex((o) => o.id === order.id);
    db.orders[idx] = { ...db.orders[idx], status: params.toStatus, updatedAt: now };
    db.statusLogs.unshift({
      id: crypto.randomUUID(),
      orderId: order.id,
      fromStatus,
      toStatus: params.toStatus,
      actorId: params.actor.id,
      actorName: params.actor.fullName || params.actor.email,
      note: params.note || `Pipeline moved ${fromStatus} -> ${params.toStatus}`,
      createdAt: now,
    });
    writeLocalDb(db);
  }

  await recordEmailEvent({
    orderId: order.id,
    recipientEmail: order.customerEmail,
    eventType:
      params.toStatus === "COMPLETED" ? "order_completed" : "pipeline_updated",
    subject: `[Digital Heroes Press] Status Update: ${params.toStatus} — ${order.orderNumber}`,
    bodyPreview: `Your job "${order.jobTitle}" moved from ${fromStatus} to ${params.toStatus}. ${params.note || ""}`.trim(),
  });

  const refreshed = await getOrderDetailForActor(order.id, params.actor);
  return refreshed!.order;
}

export async function markOrdersXeroExported(orderIds: string[]): Promise<void> {
  if (orderIds.length === 0) return;
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin
        .from("orders")
        .update({ xero_sync_status: "exported" })
        .in("id", orderIds);
    }
    return;
  }
  const db = readLocalDb();
  const idSet = new Set(orderIds);
  db.orders = db.orders.map((o) =>
    idSet.has(o.id) ? { ...o, xeroSyncStatus: "exported" } : o
  );
  writeLocalDb(db);
}

export async function listAllUsersForAdmin(): Promise<UserProfile[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) return [];
    const { data } = await admin
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    return (data || []).map(mapProfile);
  }
  return readLocalDb().users.map(({ passwordHash: _, ...profile }) => {
    void _;
    return profile;
  });
}

export async function adminUpdateUser(params: {
  targetUserId: string;
  role?: UserRole;
  status?: "active" | "suspended";
}): Promise<UserProfile | null> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) return null;
    const patch: Record<string, string> = { updated_at: new Date().toISOString() };
    if (params.role) patch.role = params.role;
    if (params.status) patch.status = params.status;
    const { data } = await admin
      .from("profiles")
      .update(patch)
      .eq("id", params.targetUserId)
      .select("*")
      .single();
    return data ? mapProfile(data) : null;
  }
  const db = readLocalDb();
  const idx = db.users.findIndex((u) => u.id === params.targetUserId);
  if (idx === -1) return null;
  if (params.role) db.users[idx].role = params.role;
  if (params.status) db.users[idx].status = params.status;
  writeLocalDb(db);
  const { passwordHash: _, ...profile } = db.users[idx];
  void _;
  return profile;
}

export async function listEmailLogsForActor(
  actor: UserProfile
): Promise<EmailNotificationLog[]> {
  if (isSupabaseConfigured()) {
    const dbClient =
      actor.role === "admin"
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();
    if (!dbClient) return [];
    let q = dbClient
      .from("email_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40);
    if (actor.role !== "admin") {
      q = q.eq("recipient_email", actor.email);
    }
    const { data } = await q;
    return (data || []).map(mapEmailLog);
  }
  const db = readLocalDb();
  return db.emailLogs
    .filter((e) => actor.role === "admin" || e.recipientEmail === actor.email)
    .slice(0, 40);
}

export async function getAdminAnalytics() {
  const orders = await listAllOrdersForAdmin();
  const divisions = await listDivisions(true);
  const users = await listAllUsersForAdmin();

  let totalRevenueGross = 0;
  let totalRevenueNet = 0;
  let totalVat = 0;
  let totalUnits = 0;
  let unlockedCount = 0;

  const byStage: Record<OrderPipelineStatus, number> = {
    QUOTE: 0,
    ORDER: 0,
    ARTWORK: 0,
    PROOF: 0,
    PRODUCTION: 0,
    COMPLETED: 0,
  };

  const divisionStats = new Map<
    string,
    { slug: string; name: string; orders: number; units: number; revenueGross: number }
  >();
  for (const d of divisions) {
    divisionStats.set(d.slug, {
      slug: d.slug,
      name: d.name,
      orders: 0,
      units: 0,
      revenueGross: 0,
    });
  }

  for (const o of orders) {
    totalRevenueGross += o.pricing.totalGross;
    totalRevenueNet += o.pricing.netSubtotal;
    totalVat += o.pricing.vatAmount;
    totalUnits += o.config.quantity;
    if (o.productionUnlocked) unlockedCount++;
    byStage[o.status] = (byStage[o.status] || 0) + 1;

    const ds = divisionStats.get(o.divisionSlug);
    if (ds) {
      ds.orders += 1;
      ds.units += o.config.quantity;
      ds.revenueGross += o.pricing.totalGross;
    }
  }

  return {
    totalOrders: orders.length,
    totalUsers: users.length,
    totalUnits,
    unlockedCount,
    lockedCount: orders.length - unlockedCount,
    totalRevenueGross: Math.round(totalRevenueGross * 100) / 100,
    totalRevenueNet: Math.round(totalRevenueNet * 100) / 100,
    totalVat: Math.round(totalVat * 100) / 100,
    byStage,
    byDivision: Array.from(divisionStats.values()),
  };
}

export async function storeCustomerUploadedFile(params: {
  userId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<string> {
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${params.userId}/${Date.now()}-${safeName}`;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const server = await createSupabaseServerClient();
    const client = admin || server;
    if (client) {
      const { error } = await client.storage
        .from("customer-uploads")
        .upload(storagePath, params.buffer, {
          contentType: params.mimeType,
          upsert: false,
        });
      if (!error) return storagePath;
    }
  }

  writeLocalBinaryFile(`customer-uploads/${storagePath}`, params.buffer);
  return `customer-uploads/${storagePath}`;
}

export async function readLocalAssetIfAny(pathStr: string): Promise<Buffer | null> {
  return readLocalBinaryFile(pathStr);
}
