-- ============================================================================
-- Digital Heroes Printworks — Production PostgreSQL / Supabase Schema
-- Covers: Multi-division parameter-driven products, corporate accounts,
--         web-to-print saved designs, order pipeline, versioned proofs + audit,
--         strictly gated production files, Xero payload storage, and email logs.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ORGANIZATIONS (Extensible corporate / multi-account ordering — §14)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  billing_email TEXT NOT NULL,
  vat_number TEXT,
  account_code TEXT NOT NULL UNIQUE,
  discount_bonus_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. PROFILES (Linked to Supabase auth.users — 3 roles: public/customer/admin)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  company_name TEXT DEFAULT '',
  vat_number TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, company_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    CASE
      WHEN NEW.raw_user_meta_data->>'role' = 'admin' THEN 'admin'
      ELSE 'customer'
    END,
    COALESCE(NEW.raw_user_meta_data->>'company_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. DIVISIONS & PARAMETER-DRIVEN PRODUCTS (§04, §14)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.divisions (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  lead_time_days TEXT NOT NULL DEFAULT '2-4 business days',
  accent_hex TEXT NOT NULL DEFAULT '#235347',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  division_id TEXT NOT NULL REFERENCES public.divisions(id) ON DELETE CASCADE,
  division_slug TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  summary TEXT NOT NULL,
  min_width_mm NUMERIC(8,2) NOT NULL,
  max_width_mm NUMERIC(8,2) NOT NULL,
  min_height_mm NUMERIC(8,2) NOT NULL,
  max_height_mm NUMERIC(8,2) NOT NULL,
  default_width_mm NUMERIC(8,2) NOT NULL,
  default_height_mm NUMERIC(8,2) NOT NULL,
  bleed_mm NUMERIC(6,2) NOT NULL DEFAULT 3,
  safe_margin_mm NUMERIC(6,2) NOT NULL DEFAULT 5,
  dpi_target INTEGER NOT NULL DEFAULT 300,
  min_unit_price NUMERIC(10,4) NOT NULL,
  rate_per_sq_cm NUMERIC(10,4) NOT NULL,
  setup_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  vat_rate NUMERIC(5,4) NOT NULL DEFAULT 0.20,
  supports_variable_data BOOLEAN NOT NULL DEFAULT false,
  supports_upload BOOLEAN NOT NULL DEFAULT true,
  cutout_zones JSONB NOT NULL DEFAULT '[]'::jsonb,
  preset_sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  volume_tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
  materials JSONB NOT NULL DEFAULT '[]'::jsonb,
  finishes JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.templates (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  division_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  default_width_mm NUMERIC(8,2) NOT NULL,
  default_height_mm NUMERIC(8,2) NOT NULL,
  background_color TEXT NOT NULL DEFAULT '#FAF9F5',
  elements JSONB NOT NULL DEFAULT '[]'::jsonb,
  sample_csv TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gallery_items (
  id TEXT PRIMARY KEY,
  division_slug TEXT NOT NULL,
  product_slug TEXT NOT NULL,
  title TEXT NOT NULL,
  client_label TEXT NOT NULL,
  dimensions_label TEXT NOT NULL,
  width_mm NUMERIC(8,2) NOT NULL,
  height_mm NUMERIC(8,2) NOT NULL,
  material_label TEXT NOT NULL,
  finish_label TEXT NOT NULL,
  quantity_label TEXT NOT NULL,
  spec_highlight TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#235347',
  background_color TEXT NOT NULL DEFAULT '#FAF9F5',
  preview_elements JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ----------------------------------------------------------------------------
-- 4. SAVED DESIGNS (§06, §09, §10)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  division_slug TEXT NOT NULL,
  template_id TEXT,
  title TEXT NOT NULL,
  config JSONB NOT NULL,
  design JSONB NOT NULL,
  preflight_score INTEGER NOT NULL DEFAULT 100,
  preflight_report JSONB NOT NULL,
  preview_svg TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saved_designs_user ON public.saved_designs(user_id, updated_at DESC);

-- ----------------------------------------------------------------------------
-- 5. ORDERS & PIPELINE (§05, §07, §08, §11)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  division_slug TEXT NOT NULL,
  job_title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ORDER' CHECK (
    status IN ('QUOTE', 'ORDER', 'ARTWORK', 'PROOF', 'PRODUCTION', 'COMPLETED')
  ),
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (
    payment_status IN ('unpaid', 'paid', 'refunded')
  ),
  payment_provider TEXT NOT NULL DEFAULT 'sandbox_pci',
  payment_intent_id TEXT NOT NULL DEFAULT '',
  config JSONB NOT NULL,
  design JSONB NOT NULL,
  pricing JSONB NOT NULL,
  preflight_report JSONB NOT NULL,
  variable_row_count INTEGER NOT NULL DEFAULT 0,
  shipping_address JSONB NOT NULL,
  xero_payload JSONB NOT NULL,
  xero_sync_status TEXT NOT NULL DEFAULT 'ready' CHECK (xero_sync_status IN ('ready', 'exported')),
  production_unlocked BOOLEAN NOT NULL DEFAULT false,
  approved_proof_version INTEGER,
  latest_proof_version INTEGER NOT NULL DEFAULT 1,
  output_folder_name TEXT NOT NULL,
  source_order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status, division_slug, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. VERSIONED PROOFS & APPROVAL AUDIT LOGS (§08)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    status IN ('pending_review', 'changes_requested', 'approved', 'superseded')
  ),
  design JSONB NOT NULL,
  config JSONB NOT NULL,
  preview_svg TEXT NOT NULL DEFAULT '',
  preflight_score INTEGER NOT NULL DEFAULT 100,
  created_by_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (order_id, version)
);

CREATE TABLE IF NOT EXISTS public.proof_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proof_id UUID NOT NULL REFERENCES public.proofs(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('submitted', 'approved', 'changes_requested')),
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('customer', 'admin')),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_status_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_name TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 7. PRODUCTION FILES (STRICTLY ADMIN-ONLY, UNLOCKED BY PROOF APPROVAL — §08, §10)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.production_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  proof_version INTEGER NOT NULL,
  file_type TEXT NOT NULL CHECK (
    file_type IN ('pdf', 'png', 'zip', 'csv_row_pdf', 'csv_row_png')
  ),
  file_name TEXT NOT NULL,
  relative_path TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  row_index INTEGER,
  dpi INTEGER NOT NULL DEFAULT 300,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_production_files_order ON public.production_files(order_id);

-- ----------------------------------------------------------------------------
-- 8. EMAIL NOTIFICATIONS LOG (§13)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  event_type TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_preview TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'logged_sandbox',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- Enforces strict customer/admin data isolation per §03 & §10!
-- ============================================================================
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proof_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

-- Public catalogue read policies
CREATE POLICY "Public read active divisions" ON public.divisions FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin manage divisions" ON public.divisions FOR ALL USING (public.is_admin());

CREATE POLICY "Public read active products" ON public.products FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin manage products" ON public.products FOR ALL USING (public.is_admin());

CREATE POLICY "Public read active templates" ON public.templates FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin manage templates" ON public.templates FOR ALL USING (public.is_admin());

CREATE POLICY "Public read gallery items" ON public.gallery_items FOR SELECT USING (true);
CREATE POLICY "Admin manage gallery" ON public.gallery_items FOR ALL USING (public.is_admin());

-- Profiles
CREATE POLICY "Users read own profile or admin" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Admin manage profiles" ON public.profiles FOR ALL USING (public.is_admin());

-- Organizations
CREATE POLICY "Org members or admin read" ON public.organizations FOR SELECT USING (
  public.is_admin() OR id IN (SELECT organization_id FROM public.profiles WHERE id = auth.uid())
);
CREATE POLICY "Admin manage orgs" ON public.organizations FOR ALL USING (public.is_admin());

-- Saved designs (strictly user-owned or admin)
CREATE POLICY "Users manage own saved designs" ON public.saved_designs FOR ALL
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- Orders (customer sees only own orders; admin sees all)
CREATE POLICY "Users read own orders or admin" ON public.orders FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Users create own orders" ON public.orders FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Admin update orders" ON public.orders FOR UPDATE USING (public.is_admin());

-- Proofs & logs (customer reads/acts on own order proofs; admin manages all)
CREATE POLICY "Users read own order proofs" ON public.proofs FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Users or admin insert proofs for own orders" ON public.proofs FOR INSERT WITH CHECK (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Users or admin update own order proofs" ON public.proofs FOR UPDATE USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);

CREATE POLICY "Users read own proof logs" ON public.proof_logs FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Users or admin insert proof logs" ON public.proof_logs FOR INSERT WITH CHECK (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);

CREATE POLICY "Users read own order status logs" ON public.order_status_logs FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Admin insert order status logs" ON public.order_status_logs FOR INSERT WITH CHECK (public.is_admin());

-- PRODUCTION FILES: STRICTLY ADMIN ONLY! Customers NEVER have access!
CREATE POLICY "Admin only production files" ON public.production_files FOR ALL USING (public.is_admin());

-- Email logs: customer sees own email notifications, admin sees all
CREATE POLICY "Users read own email logs" ON public.email_logs FOR SELECT USING (
  public.is_admin() OR recipient_email = (SELECT email FROM public.profiles WHERE id = auth.uid())
);
CREATE POLICY "Admin manage email logs" ON public.email_logs FOR ALL USING (public.is_admin());

-- ============================================================================
-- STORAGE BUCKETS (Supabase Storage)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('customer-uploads', 'customer-uploads', false),
  ('production-files', 'production-files', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Customer uploads scoped read" ON storage.objects FOR SELECT USING (
  bucket_id = 'customer-uploads' AND (public.is_admin() OR auth.uid()::text = (storage.foldername(name))[1])
);
CREATE POLICY "Customer uploads scoped write" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'customer-uploads' AND (public.is_admin() OR auth.uid()::text = (storage.foldername(name))[1])
);
CREATE POLICY "Admin only production storage" ON storage.objects FOR ALL USING (
  bucket_id = 'production-files' AND public.is_admin()
);
