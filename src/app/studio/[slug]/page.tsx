import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import { StudioWorkspace } from "@/components/designer/StudioWorkspace";
import {
  getCurrentUser,
  getProductBySlugOrId,
  getSavedDesignById,
  listDivisions,
  listProducts,
  listTemplates,
} from "@/lib/data/repository";

async function StudioContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;

  const [divisions, products, templates, product, user] = await Promise.all([
    listDivisions(false),
    listProducts(false),
    listTemplates(),
    getProductBySlugOrId(slug),
    getCurrentUser(),
  ]);

  if (!product) {
    notFound();
  }

  let savedDesign = null;
  const designId = typeof sp.designId === "string" ? sp.designId : null;
  if (designId && user) {
    savedDesign = await getSavedDesignById(designId, user);
  }

  const w = Number(sp.w || savedDesign?.config.widthMm || 0) || undefined;
  const h = Number(sp.h || savedDesign?.config.heightMm || 0) || undefined;
  const m =
    typeof sp.m === "string" ? sp.m : savedDesign?.config.materialId || undefined;
  const f =
    typeof sp.f === "string" ? sp.f : savedDesign?.config.finishId || undefined;
  const q = Number(sp.q || savedDesign?.config.quantity || 0) || undefined;

  return (
    <StudioWorkspace
      divisions={divisions}
      products={products}
      templates={templates}
      initialProduct={product}
      initialWidthMm={w}
      initialHeightMm={h}
      initialMaterialId={m}
      initialFinishId={f}
      initialQuantity={q}
      initialDesign={savedDesign?.design ?? null}
      initialJobTitle={savedDesign?.title}
      currentUser={user}
    />
  );
}

export default function StudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-xs text-slate-text">
              Initializing Print Studio &amp; safe-zone constraints...
            </div>
          }
        >
          <StudioContent params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
