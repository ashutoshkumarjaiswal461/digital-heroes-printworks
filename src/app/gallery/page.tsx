import React, { Suspense } from "react";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import { WorkGallery } from "@/components/storefront/WorkGallery";
import {
  listDivisions,
  listGalleryItems,
  listProducts,
  listTemplates,
} from "@/lib/data/repository";

async function GalleryContent() {
  const [divisions, products, templates, items] = await Promise.all([
    listDivisions(false),
    listProducts(false),
    listTemplates(),
    listGalleryItems(),
  ]);
  return (
    <WorkGallery
      divisions={divisions}
      products={products}
      templates={templates}
      items={items}
    />
  );
}

export default function GalleryPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-xs text-slate-text">
              Loading work gallery...
            </div>
          }
        >
          <GalleryContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
