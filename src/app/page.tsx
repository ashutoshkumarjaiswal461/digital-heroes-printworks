import React, { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  Printer,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import { DivisionHub } from "@/components/storefront/DivisionHub";
import { InstantCalculator } from "@/components/storefront/InstantCalculator";
import { WorkGallery } from "@/components/storefront/WorkGallery";
import {
  listDivisions,
  listGalleryItems,
  listProducts,
  listTemplates,
} from "@/lib/data/repository";

async function StorefrontBody() {
  const [divisions, products, templates, gallery] = await Promise.all([
    listDivisions(false),
    listProducts(false),
    listTemplates(),
    listGalleryItems(),
  ]);

  return (
    <>
      <DivisionHub divisions={divisions} products={products} />
      <InstantCalculator divisions={divisions} products={products} />
      <WorkGallery
        divisions={divisions}
        products={products}
        templates={templates}
        items={gallery}
      />
    </>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />

      <main className="flex-1">
        {/* Boutique-Industrial Architectural Hero */}
        <section className="relative overflow-hidden border-b border-hairline bg-ink text-paper">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20 lg:px-8">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-sm border border-paper/20 bg-paper/5 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-copper">
                § 00 · Multi-Division Web-to-Print · Edition 2026
              </div>

              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl">
                Six print divisions,{" "}
                <span className="font-serif italic font-normal text-emerald-300">
                  one owned platform.
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-paper/80 sm:text-lg">
                Configure dynamic millimeter sizing, design inside real safe zones,
                merge CSV athlete or batch data, and approve versioned proofs. The
                moment an order is approved, our server builds 300 DPI press-ready
                PDFs &amp; PNGs automatically.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="#calculator"
                  className="inline-flex items-center gap-2 rounded-sm bg-accent px-5 py-3 text-sm font-bold text-white transition hover:bg-accent-hover"
                >
                  Open Instant Calculator
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/studio/tyvek-race-bibs"
                  className="inline-flex items-center gap-2 rounded-sm border border-paper/25 bg-paper/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-paper/20"
                >
                  Launch Print Designer
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-sm border border-copper/50 bg-copper/15 px-4 py-3 font-mono text-xs font-semibold text-copper transition hover:bg-copper hover:text-white"
                >
                  Demo Logins (Customer &amp; Admin)
                </Link>
              </div>
            </div>

            {/* Technical Production Telemetry Card */}
            <div className="lg:col-span-5">
              <div className="rounded-sm border border-paper/15 bg-paper/5 p-6 backdrop-blur-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper/15 pb-3">
                  <span className="font-mono text-[11px] uppercase tracking-widest text-paper/65">
                    Press Pipeline Architecture
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-emerald-300 whitespace-nowrap">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                    Transactional · No Subscription
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 font-mono">
                  <div className="rounded-sm border border-paper/10 bg-ink/60 p-3.5">
                    <span className="text-[10px] uppercase text-paper/55">Divisions</span>
                    <p className="mt-1 text-2xl font-bold text-white">06</p>
                    <p className="mt-0.5 text-[11px] text-paper/70">Parameter-driven</p>
                  </div>
                  <div className="rounded-sm border border-paper/10 bg-ink/60 p-3.5">
                    <span className="text-[10px] uppercase text-paper/55">Print Output</span>
                    <p className="mt-1 text-2xl font-bold text-copper">300 DPI</p>
                    <p className="mt-0.5 text-[11px] text-paper/70">Bleed + Crop Marks</p>
                  </div>
                  <div className="rounded-sm border border-paper/10 bg-ink/60 p-3.5">
                    <span className="text-[10px] uppercase text-paper/55">Bulk Merge</span>
                    <p className="mt-1 text-2xl font-bold text-white">CSV</p>
                    <p className="mt-0.5 text-[11px] text-paper/70">Shrink-to-fit engine</p>
                  </div>
                  <div className="rounded-sm border border-paper/10 bg-ink/60 p-3.5">
                    <span className="text-[10px] uppercase text-paper/55">Proof Gate</span>
                    <p className="mt-1 text-2xl font-bold text-emerald-300">v1 · v2</p>
                    <p className="mt-0.5 text-[11px] text-paper/70">Locked until approved</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-paper/15 pt-4 text-xs text-paper/80">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>Zero duplicate SKUs — live width/height mm pricing</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>Xero-ready VAT invoice schema on every order</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6 Divisions + Instant Calculator + Work Gallery */}
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-xs text-slate-text">
              Loading divisions, live pricing engine, and proof gallery...
            </div>
          }
        >
          <StorefrontBody />
        </Suspense>

        {/* § 04 Server-Side Print-File Engine & Approval Gate Section */}
        <section className="border-t border-hairline bg-surface py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-accent">
                § 04 · Where It Earns Its Keep
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
                From safe-zone artwork to{" "}
                <span className="font-serif italic font-normal text-accent">
                  press-ready files.
                </span>
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Sliders,
                  code: "STEP 01",
                  title: "Safe-Zone Constrained Studio",
                  desc: "Elements stay strictly inside printable margins and hardware cutout clearance zones. Preflight scores every layout 0–100.",
                },
                {
                  icon: FileSpreadsheet,
                  code: "STEP 02",
                  title: "Server CSV Variable Merge",
                  desc: "Upload race bib or trophy winner CSVs. Per-placeholder shrink-to-fit & tracking rules auto-fit every single row.",
                },
                {
                  icon: Lock,
                  code: "STEP 03",
                  title: "Versioned Proof Approval Gate",
                  desc: "Revisions v1, v2... carry full audit logs. Production files stay cryptographically locked until the customer approves.",
                },
                {
                  icon: Printer,
                  code: "STEP 04",
                  title: "Automated PDF & 300 DPI PNG",
                  desc: "Admin downloads structured OrderID_ProductType_Date_Output ZIP bundles with TrimBox, BleedBox, and per-row outputs.",
                },
              ].map((step) => (
                <div
                  key={step.code}
                  className="rounded-sm border border-hairline bg-paper p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-copper">
                      {step.code}
                    </span>
                    <step.icon className="h-4 w-4 text-accent" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-text">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-sm border border-ink bg-ink p-6 text-paper">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-300 shrink-0" />
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Evaluating as Customer or Press Administrator?
                  </h3>
                  <p className="mt-1 text-xs text-paper/75">
                    Sign in with one click on the login screen to test Customer Dashboard
                    proof approvals &amp; 1-click reorder, or open the Admin Production
                    Pipeline &amp; Xero exports.
                  </p>
                </div>
              </div>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-sm bg-copper px-4 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
              >
                Open Login &amp; Test Credentials
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
