import React, { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import {
  listDivisions,
  listProducts,
  listTemplates,
} from "@/lib/data/repository";
import { formatGBP } from "@/lib/pricing/engine";

async function DivisionDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [divisions, products, templates] = await Promise.all([
    listDivisions(false),
    listProducts(false),
    listTemplates(),
  ]);

  const division = divisions.find((d) => d.slug === slug);
  if (!division) notFound();

  const divProducts = products.filter((p) => p.divisionSlug === division.slug);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="font-mono text-xs font-bold uppercase tracking-widest text-accent">
        {division.code} · Division Specifications
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold text-ink">
        {division.name}
      </h1>
      <p className="mt-3 max-w-2xl text-base text-slate-text">
        {division.description}
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {divProducts.map((product) => {
          const prodTemplates = templates.filter(
            (t) => t.productId === product.id
          );
          return (
            <div
              key={product.id}
              className="rounded-sm border border-hairline bg-surface p-6"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-accent">
                  PARAMETER ENGINE
                </span>
                <span className="font-mono text-xs text-slate-text">
                  {product.dpiTarget} DPI · {product.bleedMm}mm bleed
                </span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold text-ink">
                {product.name}
              </h2>
              <p className="mt-2 text-sm text-slate-text">{product.summary}</p>

              <dl className="mt-5 grid grid-cols-2 gap-3 border-y border-hairline py-4 font-mono text-xs">
                <div>
                  <dt className="text-slate-text">Width Bounds</dt>
                  <dd className="font-bold text-ink">
                    {product.minWidthMm}–{product.maxWidthMm} mm
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-text">Height Bounds</dt>
                  <dd className="font-bold text-ink">
                    {product.minHeightMm}–{product.maxHeightMm} mm
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-text">Base Unit</dt>
                  <dd className="font-bold text-ink">
                    From {formatGBP(product.minUnitPrice)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-text">CSV Merge</dt>
                  <dd className="font-bold text-ink">
                    {product.supportsVariableData ? "Supported" : "Standard"}
                  </dd>
                </div>
              </dl>

              {prodTemplates.length > 0 && (
                <p className="mt-4 font-mono text-xs text-slate-text">
                  Templates: {prodTemplates.map((t) => t.name).join(", ")}
                </p>
              )}

              <Link
                href={`/studio/${product.slug}`}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-sm bg-accent px-4 py-3 text-sm font-bold text-white transition hover:bg-accent-hover"
              >
                Open Configurator &amp; Print Designer
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DivisionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-xs text-slate-text">
              Loading division parameters...
            </div>
          }
        >
          <DivisionDetailContent params={params} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
